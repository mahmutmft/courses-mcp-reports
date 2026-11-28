import { timingSafeEqual, createHash, randomUUID } from 'node:crypto';
export function authorized(header, password) {
 if (!password || password.length < 24 || !header?.startsWith('Bearer ')) return false;
 const hash = value => createHash('sha256').update(value).digest();
 return timingSafeEqual(hash(header.slice(7)), hash(password));
}
import { validateReport } from './validation.mjs';
export { validateReport } from './validation.mjs';
export function createStore(db) {
 db.exec(`CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), data TEXT NOT NULL, moderated_at TEXT)`);
 return {
  insert(data) { const id=randomUUID(); db.prepare('INSERT INTO reports (id,created_at,data) VALUES (?,?,?)').run(id,new Date().toISOString(),JSON.stringify(validateReport(data))); return id; },
  list(status) { return db.prepare('SELECT * FROM reports WHERE status=? ORDER BY created_at DESC LIMIT 100').all(status).map(row=>({...row,data:JSON.parse(row.data)})); },
  moderate(id,status) { if (!['approved','rejected','pending'].includes(status)) throw new Error('Invalid status.'); return db.prepare('UPDATE reports SET status=?,moderated_at=? WHERE id=?').run(status,new Date().toISOString(),id).changes; },
  publicList() { return this.list('approved').map(({id,created_at,data})=>({id,created_at,type:data.type,title:data.title,description:data.description})); }
 };
}
