import { validateReport, ValidationError } from './validation.mjs';
const headers = {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'};
const json = (status,body) => new Response(JSON.stringify(body),{status,headers});
async function digest(value) { return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))); }
async function authorized(request,secret) {
 const value=request.headers.get('Authorization');
 if(typeof secret!=='string'||secret.length<24||!value?.startsWith('Bearer ')) return false;
 const [a,b]=await Promise.all([digest(value.slice(7)),digest(secret)]);
 let difference=0;for(let i=0;i<a.length;i++)difference|=a[i]^b[i];return difference===0;
}
async function readBody(request) {
 if(!request.headers.get('Content-Type')?.startsWith('application/json')) throw new ValidationError('JSON required.');
 if(Number(request.headers.get('Content-Length'))>65536) throw new ValidationError('Report is too large.');
 if(!request.body) throw new ValidationError('Request body is required.');
 const reader=request.body.getReader();const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();throw new ValidationError('Report is too large.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new ValidationError('Invalid JSON.');}
}
export async function handleApi(request,env) {
 try {
  const url=new URL(request.url);const path=url.pathname;
  if(!['GET','POST','PATCH'].includes(request.method)) return json(405,{error:'Method not allowed.'});
  if(request.method!=='GET' && request.headers.get('Origin')!==env.APP_ORIGIN) return json(403,{error:'Invalid request origin.'});
  const admin=path.startsWith('/api/admin/');
  if(admin && !await authorized(request,env.ADMIN_PASSWORD)) return json(401,{error:'Administrator sign-in required.'});
  if(!env.DB) return json(503,{error:'Private storage is not available yet. Please try again later.'});
  if(path==='/api/reports' && request.method==='POST') {
   if(typeof env.ADMIN_PASSWORD!=='string'||env.ADMIN_PASSWORD.length<24) return json(503,{error:'Private submissions are not available yet. Please try again later.'});
   const data=validateReport(await readBody(request));
   const hour=Math.floor(Date.now()/3600000);
   const ip=request.headers.get('CF-Connecting-IP')||'local';
   const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.ADMIN_PASSWORD),{name:'HMAC',hash:'SHA-256'},false,['sign']);
   const hash=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`intake:${hour}:${ip}`)));
   const bucket=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
   const allowance=await env.DB.prepare('INSERT INTO intake_limits(bucket,count,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<5 RETURNING count').bind(bucket,(hour+2)*3600000).first();
   if(!allowance) return json(429,{error:'Too many reports. Please try again in an hour.'});
   await env.DB.prepare('DELETE FROM intake_limits WHERE expires_at < ?').bind(Date.now()).run();
   const id=crypto.randomUUID();
   await env.DB.prepare('INSERT INTO reports(id,created_at,data) VALUES (?,?,?)').bind(id,new Date().toISOString(),JSON.stringify(data)).run();
   return json(201,{id,status:'pending'});
  }
  if(path==='/api/updates' && request.method==='GET') {
   const {results}=await env.DB.prepare("SELECT id,created_at,json_extract(data,'$.type') AS type,json_extract(data,'$.title') AS title,json_extract(data,'$.description') AS description FROM reports WHERE status='approved' ORDER BY created_at DESC LIMIT 100").all();
   return json(200,{reports:results});
  }
  if(path==='/api/admin/reports' && request.method==='GET') {
   const status=url.searchParams.get('status')||'pending';
   if(!['pending','approved','rejected'].includes(status))throw new ValidationError('Invalid status.');
   const {results}=await env.DB.prepare('SELECT * FROM reports WHERE status=? ORDER BY created_at DESC LIMIT 100').bind(status).all();
   return json(200,{reports:results.map(row=>({...row,data:JSON.parse(row.data)}))});
  }
  if(/^\/api\/admin\/reports\/[a-f0-9-]+$/.test(path) && request.method==='PATCH') {
   const body=await readBody(request);
   if(!body||!['pending','approved','rejected'].includes(body.status))throw new ValidationError('Invalid status.');
   const result=await env.DB.prepare('UPDATE reports SET status=?,moderated_at=? WHERE id=?').bind(body.status,new Date().toISOString(),path.split('/').pop()).run();
   return result.meta.changes ? json(200,{ok:true}):json(404,{error:'Not found.'});
  }
  return json(404,{error:'Not found.'});
 }catch(error){return error instanceof ValidationError?json(400,{error:error.message}):json(503,{error:'The service is temporarily unavailable. Please try again.'});}
}
