import type {Env} from './env';
import {identitySecret,verifyToken} from './identity';
const ready=new WeakSet<D1Database>();
export async function initHandles(db:D1Database){
 if(ready.has(db))return;
 await db.batch([
 db.prepare('CREATE TABLE IF NOT EXISTS handles_v2(player TEXT PRIMARY KEY,nick TEXT COLLATE NOCASE UNIQUE NOT NULL,changed INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS handle_migrations(version INTEGER PRIMARY KEY)')]);await db.batch([
 db.prepare(`INSERT OR IGNORE INTO handles_v2
 SELECT p.player,trim(p.nick),0 FROM racer_profiles p LEFT JOIN names n ON n.nick=p.nick AND n.player=p.player
 WHERE NOT EXISTS(SELECT 1 FROM handle_migrations WHERE version=2)
 ORDER BY COALESCE(n.updated,9223372036854775807),p.player`),
 db.prepare(`INSERT OR IGNORE INTO handles_v2
 SELECT player,trim(nick),0 FROM names WHERE upper(trim(nick))!='PLAYER' AND length(trim(nick)) BETWEEN 3 AND 16
 AND NOT EXISTS(SELECT 1 FROM handle_migrations WHERE version=2)
 AND player NOT IN(SELECT player FROM racer_profiles) ORDER BY updated DESC,player`),
 db.prepare('INSERT OR IGNORE INTO handle_migrations VALUES(2)')]);
 ready.add(db);
}
export async function label(db:D1Database,id:string){
 return await db.prepare('SELECT nick FROM handles_v2 WHERE player=?').bind(id).first<string>('nick')||'Guest#'+id.slice(0,10);
}
export async function claim(db:D1Database,id:string,nick:string,avatar:number,country:string,share:boolean,now=Date.now()){
 const result=await db.batch([
 db.prepare(`INSERT OR IGNORE INTO handles_v2(player,nick,changed) VALUES(?,?,0)
 ON CONFLICT(player) DO UPDATE SET nick=excluded.nick,changed=CASE WHEN handles_v2.nick=excluded.nick THEN changed ELSE ? END
 WHERE (handles_v2.nick=excluded.nick OR changed<=?) AND NOT EXISTS(SELECT 1 FROM handles_v2 WHERE nick=? AND player<>?)`)
 .bind(id,nick,now,now-30*86400000,nick,id),
 db.prepare(`INSERT INTO racer_profiles(player,nick,avatar,country,share)
 SELECT player,nick,?,?,? FROM handles_v2 WHERE player=? AND nick=? COLLATE BINARY
 ON CONFLICT(player) DO UPDATE SET nick=excluded.nick,avatar=excluded.avatar,country=excluded.country,share=excluded.share`).bind(avatar,country,share?1:0,id,nick),
 db.prepare('SELECT player FROM handles_v2 WHERE nick=?').bind(nick)]);
 return result[1]?.meta.changes?200:result[2]?.results.length?409:429;
}
export async function authenticateSeat(env:Env,a:any,quick:boolean){
 const token=String(a.token||'');delete a.token;
 const id=await verifyToken(identitySecret(env),token);
 const row=id?await env.DB.prepare('SELECT h.nick,p.avatar,p.country,p.share FROM handles_v2 h JOIN racer_profiles p ON p.player=h.player WHERE h.player=?').bind(id).first<{nick:string,avatar:number,country:string,share:number}>():null;
 const p=row&&(!quick||row.share)?row:null;
 a.publicNick=p?.nick||'';a.name=p?.nick||'Guest';a.avatar=p?.avatar??null;a.country=p?.country||'';
 a.guest=!p;a.racerId=p?id:null;
}
