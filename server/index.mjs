import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, extname, dirname, sep } from 'node:path';
import { authorized, createStore } from './store.mjs';
import { ValidationError } from './validation.mjs';
const port=Number(process.env.PORT || 4323);
const host=process.env.HOST || '127.0.0.1';
const origin=process.env.APP_ORIGIN || `http://${host}:${port}`;
const dbPath=resolve(process.env.DATABASE_PATH || 'data/reports.sqlite');
mkdirSync(dirname(dbPath),{recursive:true});
const db=new DatabaseSync(dbPath); db.exec('PRAGMA journal_mode=WAL;');
const store=createStore(db); const root=resolve('dist'); const limits=new Map();
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.png':'image/png'};
createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','same-origin'); res.setHeader('X-Frame-Options','DENY');
 try {
  const url=new URL(req.url,origin); const path=url.pathname;
  if(path.startsWith('/api/')) {
   res.setHeader('Cache-Control','no-store');
   if(!['GET','POST','PATCH'].includes(req.method)) return json(res,405,{error:'Method not allowed.'});
   if(req.method!=='GET' && req.headers.origin!==origin) return json(res,403,{error:'Invalid request origin.'});
   const admin=path.startsWith('/api/admin/');
   if(admin && !authorized(req.headers.authorization,process.env.ADMIN_PASSWORD)) return json(res,401,{error:'Invalid administrator credentials or administrator access is not configured.'});
   let body={};
   if(req.method!=='GET') {
    if(!req.headers['content-type']?.startsWith('application/json')) return json(res,415,{error:'JSON required.'});
    const chunks=[]; let size=0;
    for await(const chunk of req) {size+=chunk.length;if(size>65536) {json(res,413,{error:'Report is too large.'});req.destroy();return;}chunks.push(chunk);}
    try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return json(res,400,{error:'Invalid JSON.'});}
   }
   if(path==='/api/reports' && req.method==='POST') {
    const now=Date.now(); const ip=req.socket.remoteAddress; const times=(limits.get(ip)||[]).filter(t=>now-t<3600000);
    if(times.length>=5) return json(res,429,{error:'Too many reports. Please try again in an hour.'});
    const id=store.insert(body); times.push(now); limits.set(ip,times);
    if(limits.size>10000) for(const [key,values] of limits) if(values.every(t=>now-t>=3600000)) limits.delete(key);
    return json(res,201,{id,status:'pending'});
   }
   if(path==='/api/updates' && req.method==='GET') return json(res,200,{reports:store.publicList()});
   if(path==='/api/admin/reports' && req.method==='GET') {
    const status=url.searchParams.get('status')||'pending';
    if(!['pending','approved','rejected'].includes(status))return json(res,400,{error:'Invalid status.'});
    return json(res,200,{reports:store.list(status)});
   }
   if(/^\/api\/admin\/reports\/[a-f0-9-]+$/.test(path) && req.method==='PATCH') return json(res,store.moderate(path.split('/').pop(),body.status)?200:404,{ok:true});
   return json(res,404,{error:'Not found.'});
  }
  if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed.'});
  const file=resolve(root,'.'+decodeURIComponent(path));
  if(file!==root&&!file.startsWith(root+sep))return json(res,404,{error:'Not found.'});
  const target=statSync(file).isDirectory()?resolve(file,'index.html'):file;
  res.setHeader('Content-Type',mime[extname(target)]||'application/octet-stream');
  res.setHeader('Cache-Control','no-store');
  res.end(req.method==='HEAD'?undefined:readFileSync(target));
 }catch(error){const missing=error.code==='ENOENT';json(res,missing?404:error instanceof ValidationError?400:503,{error:missing?'Not found.':error instanceof ValidationError?error.message:'The service is temporarily unavailable. Please try again.'});}
}).listen(port,host,()=>console.log(`Reports server: ${origin}\nAdministrator: ${origin}/admin/\n${process.env.ADMIN_PASSWORD?.length>=24?'Admin access configured.':'Admin access disabled: set ADMIN_PASSWORD with at least 24 characters.'}`));
