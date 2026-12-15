import { loadWorld } from './world.mjs'
const db = await loadWorld()
const q = async (s, p = []) => (await db.query(s, p)).rows
console.log(await q(`select nspname, (select count(*) from pg_class c where c.relnamespace=n.oid and c.relkind in ('r','v','m','p','f')) rels, (select count(*) from pg_proc p where p.pronamespace=n.oid) fns from pg_namespace n where nspname !~ '^pg_' and nspname<>'information_schema' order by 1`))
const f = await q(`select n.nspname s, count(*)::int n, count(*) filter (where has_function_privilege('anon',p.oid,'execute'))::int anon, count(*) filter (where has_function_privilege('authenticated',p.oid,'execute'))::int auth, count(*) filter (where p.prosecdef and has_function_privilege('authenticated',p.oid,'execute'))::int auth_sd from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname !~ '^pg_' and n.nspname<>'information_schema' and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') group by 1 order by 1`)
console.log(f)
await db.close()
