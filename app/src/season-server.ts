import type {Env} from './env';
import {identitySecret,verifyToken} from './identity';
const ready=new WeakSet<D1Database>();
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'cache-control':'no-store'}});
export async function seasonTables(db:D1Database){
 if(ready.has(db))return;
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS racer_save(player TEXT PRIMARY KEY, revision INTEGER, data TEXT, stamp INTEGER)'),
  db.prepare('CREATE TABLE IF NOT EXISTS crew_links(player TEXT,peer TEXT,invite TEXT,expires INTEGER,PRIMARY KEY(player,peer))'),
  db.prepare('CREATE TABLE IF NOT EXISTS race_points(match TEXT,player TEXT,points INTEGER,won INTEGER,PRIMARY KEY(match,player))')
 ]);
 await db.prepare("CREATE INDEX IF NOT EXISTS crew_in ON crew_links(peer)").run();
 ready.add(db)
}
export async function seasonRequest(req:Request,env:Env){
 if(req.method!=='POST')return reply({},405);
 const raw=await req.text();if(raw.length>50000)return reply({},413);
 const a=JSON.parse(raw||'{}');
 const id=await verifyToken(identitySecret(env),String(a.token||''));
 if(!id)return reply({},401);
 const db=env.DB;await seasonTables(db);
 if(a.op==='load'||a.op==='save'){
  if(a.op==='save'){
   const data=JSON.stringify(a.data),rev=a.revision;
   if(!Number.isSafeInteger(rev)||rev<0||!a.data||Array.isArray(a.data)||typeof a.data!=='object'||data.length>42000||/[<>]|__proto__/.test(data))return reply({},400);
   const write=rev===0?db.prepare('INSERT OR IGNORE INTO racer_save VALUES(?,1,?,?)').bind(id,data,Date.now()):
    db.prepare('UPDATE racer_save SET data=?,stamp=?,revision=revision+1 WHERE player=? AND revision=?').bind(data,Date.now(),id,rev);
   if(!(await write.run()).meta.changes)return reply({conflict:true},409);
   return reply({revision:rev+1})
  }
  const row=await db.prepare('SELECT revision,data,stamp FROM racer_save WHERE player=?').bind(id).first<{revision:number,data:string,stamp:number}>();
  return reply(row?{...row,data:JSON.parse(row.data)}:{revision:0})
 }
 if(a.op==='ladder'){
  const board=await db.prepare('SELECT h.nick,SUM(r.points) pts,SUM(r.won) wins FROM race_points r JOIN handles_v2 h ON h.player=r.player GROUP BY r.player ORDER BY pts DESC,wins DESC LIMIT 25').all();
  const me=await db.prepare('SELECT SUM(points) pts FROM race_points WHERE player=?').bind(id).first();
  return reply({board:board.results,me})
 }
 const mine=await db.prepare('SELECT nick FROM handles_v2 WHERE player=?').bind(id).first();
 if(!mine)return reply({error:'Save a username in Profile first.'},400);
 if(['add','remove','invite'].includes(a.op)){
  const peer=await db.prepare('SELECT player FROM handles_v2 WHERE nick=?').bind(String(a.name||'').trim()).first<string>('player');
  if(!peer||id===peer)return reply({error:'Enter another registered racer’s name.'},400);
  if(a.op==='add')await db.prepare('INSERT OR IGNORE INTO crew_links(player,peer) SELECT ?,? WHERE (SELECT COUNT(*) FROM crew_links WHERE player=?)<50').bind(id,peer,id).run();
  if(a.op==='remove')await db.prepare('DELETE FROM crew_links WHERE (player=? AND peer=?) OR (player=? AND peer=?)').bind(id,peer,peer,id).run();
  if(a.op==='invite'&&/^[A-Z2-9]{6}$/.test(a.code))await db.prepare('UPDATE crew_links SET invite=?,expires=? WHERE player=? AND peer=? AND EXISTS(SELECT 1 FROM crew_links WHERE player=? AND peer=?)').bind(a.code,Date.now()+300000,id,peer,peer,id).run();
 }
 const crew=await db.prepare(`SELECT h.nick, o.player IS NOT NULL sent,i.player IS NOT NULL incoming,CASE WHEN i.expires>? AND o.player IS NOT NULL THEN i.invite END code FROM
 (SELECT player AS friend FROM crew_links WHERE peer=? UNION SELECT peer FROM crew_links WHERE player=?) f JOIN handles_v2 h ON f.friend=h.player
 LEFT JOIN crew_links o ON o.player=? AND o.peer=f.friend LEFT JOIN crew_links i ON i.player=f.friend AND i.peer=?
 ORDER BY code DESC,sent DESC,h.nick LIMIT 100`).bind(Date.now(),id,id,id,id).all();
 return reply({crew:crew.results})
}
