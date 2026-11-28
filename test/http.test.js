import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
test('HTTP moderation protects private data and requires origin + admin access',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'courses-reports-'));const secret=randomBytes(32).toString('hex');const port=14323;const origin=`http://127.0.0.1:${port}`;
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:String(port),APP_ORIGIN:origin,DATABASE_PATH:join(dir,'test.sqlite'),ADMIN_PASSWORD:secret},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(new Error('Server exited')));setTimeout(()=>reject(new Error('Server startup timeout')),10000).unref();});
  const payload={type:'bug',title:'Test title',description:'A detailed reproduction of the issue.',context:'private context',consent:true};
  const post=(path,body,auth)=>fetch(origin+path,{method:path==='/api/reports'?'POST':'PATCH',headers:{'content-type':'application/json',Origin:origin,...(auth?{Authorization:`Bearer ${auth}`}:{})},body:JSON.stringify(body)});
  assert.equal((await fetch(origin+'/api/admin/reports')).status,401);
  assert.equal((await fetch(origin+'/api/reports',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)})).status,403);
  const submitted=await post('/api/reports',payload);assert.equal(submitted.status,201);const {id}=await submitted.json();
  assert.deepEqual((await(await fetch(origin+'/api/updates')).json()).reports,[]);
  assert.equal((await post('/api/admin/reports/'+id,{status:'approved'})).status,401);
  assert.equal((await post('/api/admin/reports/'+id,{status:'approved'},secret)).status,200);
  const published=await(await fetch(origin+'/api/updates')).json();assert.equal(published.reports.length,1);assert.equal(JSON.stringify(published).includes('private context'),false);
  await post('/api/admin/reports/'+id,{status:'rejected'},secret);assert.deepEqual((await(await fetch(origin+'/api/updates')).json()).reports,[]);
 }finally{child.kill();await new Promise(resolve=>child.once('exit',resolve));rmSync(dir,{recursive:true,force:true});}
});
