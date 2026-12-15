import { loadWorld } from './world.mjs'
const db = await loadWorld()
for (const n of process.argv.slice(2)) { const r = await db.query(`select pg_get_functiondef(p.oid) d from pg_proc p where p.oid = $1::regprocedure`, [n]); console.log(r.rows[0].d) }
await db.close()
