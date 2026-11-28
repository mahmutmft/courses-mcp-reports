import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createStore, authorized, validateReport } from '../server/store.mjs';
const report={type:'bug',title:'Missing source',description:'The result is missing its source link.',context:'PRIVATE diagnostic data',consent:true};
test('new reports are private; only explicit approval publishes safe fields; rejection hides again',()=>{
 const db=new DatabaseSync(':memory:');const store=createStore(db);const id=store.insert(report);
 assert.equal(store.list('pending').length,1);assert.deepEqual(store.publicList(),[]);
 store.moderate(id,'approved');assert.equal(store.publicList().length,1);
 assert.equal(JSON.stringify(store.publicList()).includes('PRIVATE'),false);
 assert.deepEqual(Object.keys(store.publicList()[0]).sort(),['id','created_at','type','title','description'].sort());
 store.moderate(id,'rejected');assert.deepEqual(store.publicList(),[]);db.close();
});
test('admin access fails closed and validates bearer secret',()=>{
 const secret='a'.repeat(32);assert.equal(authorized(null,secret),false);assert.equal(authorized('Bearer '+secret,undefined),false);assert.equal(authorized('Bearer '+secret,'short'),false);assert.equal(authorized('Bearer '+'b'.repeat(32),secret),false);assert.equal(authorized('Bearer '+secret,secret),true);
});
test('server rejects invalid consent, unknown categories and oversized content',()=>{
 assert.throws(()=>validateReport({...report,consent:false}));assert.throws(()=>validateReport({...report,type:'other'}));assert.throws(()=>validateReport({...report,title:'x'.repeat(101)}));assert.throws(()=>validateReport({...report,description:[]}));
});
