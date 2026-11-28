import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { handleApi } from '../server/worker.mjs';
function fixture() {
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('../migrations/0001_reports.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){let values=[];return {bind(...args){values=args;return this;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},async run(){return {meta:{changes:sqlite.prepare(sql).run(...values).changes}};}};}};
 const env={DB,APP_ORIGIN:'https://report.example.test',ADMIN_PASSWORD:randomBytes(32).toString('hex')};
 const call=(path,method='GET',body,admin=false,origin=env.APP_ORIGIN)=>handleApi(new Request(env.APP_ORIGIN+path,{method,headers:{'Content-Type':'application/json',Origin:origin,'CF-Connecting-IP':'192.0.2.1',...(admin?{Authorization:`Bearer ${env.ADMIN_PASSWORD}`}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
 return {sqlite,env,call};
}
const payload={type:'bug',title:'Synthetic report',description:'A sufficiently detailed private description.',context:'private-only context',consent:true};
test('Cloudflare API keeps reports private, allows explicit approval and hides rejected records',async()=>{
 const {sqlite,call}=fixture();try{
 assert.equal((await call('/api/admin/reports')).status,401);
 assert.equal((await call('/api/reports','POST',payload,false,'https://wrong.example')).status,403);
 const receipt=await call('/api/reports','POST',payload);assert.equal(receipt.status,201);const {id}=await receipt.json();
 assert.deepEqual((await(await call('/api/updates')).json()).reports,[]);
 const inbox=await(await call('/api/admin/reports','GET',undefined,true)).json();assert.equal(inbox.reports[0].data.context,'private-only context');
 assert.equal((await call('/api/admin/reports/'+id,'PATCH',{status:'approved'})).status,401);
 assert.equal((await call('/api/admin/reports/'+id,'PATCH',{status:'approved'},true)).status,200);
 const publicData=await(await call('/api/updates')).json();assert.equal(publicData.reports.length,1);assert.equal(JSON.stringify(publicData).includes('private-only'),false);
 await call('/api/admin/reports/'+id,'PATCH',{status:'rejected'},true);assert.deepEqual((await(await call('/api/updates')).json()).reports,[]);
 }finally{sqlite.close();}
});
test('Cloudflare persistent intake limit permits five reports and blocks the sixth',async()=>{
 const {sqlite,call}=fixture();try{for(let i=0;i<5;i++)assert.equal((await call('/api/reports','POST',payload)).status,201);assert.equal((await call('/api/reports','POST',payload)).status,429);
 const bucket=sqlite.prepare('SELECT * FROM intake_limits').get();assert.equal(bucket.bucket.includes('192.0.2.1'),false);
 }finally{sqlite.close();}
});
test('Cloudflare failures are bounded and never expose database details',async()=>{
 const {sqlite,call,env}=fixture();
 assert.equal((await call('/api/reports','POST',{...payload,consent:false})).status,400);
 const response=await call('/api/reports','POST',{...payload,context:'x'.repeat(70000)});assert.equal(response.status,400);
 sqlite.close();const failed=await call('/api/updates');assert.equal(failed.status,503);assert.doesNotMatch(await failed.text(),/sqlite|SELECT|database/i);
 env.ADMIN_PASSWORD='';assert.equal((await call('/api/admin/reports','GET',undefined,true)).status,401);
});
