import { loadWorld } from './world.mjs'
const db = await loadWorld()
const r = await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name='players'`)
console.log(r.rows.map(x=>x.column_name).join(' '))
const n = await db.query(`select * from public.nations where code in ('PRT','ESP')`)
console.log(JSON.stringify(n.rows))
await db.close()
