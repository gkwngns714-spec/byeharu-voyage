import { loadWorld } from './world.mjs'
const db = await loadWorld()
const e = await db.query(`select fn from public.client_rpc_entry_points() order by 1`)
console.log(e.rows.map(r=>r.fn).join('\n'))
await db.close()
