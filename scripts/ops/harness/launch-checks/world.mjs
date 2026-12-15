// Loads the local PGlite world through the cache-aware path (never from zero: BYEHARU_PREFIX_CACHE=required).
import { applyChainCached } from '../../../db/apply-chain.mjs'
process.env.BYEHARU_PREFIX_CACHE ??= 'required'
export async function loadWorld() {
  const t = Date.now()
  const chain = await applyChainCached({ log: (...a) => console.log('[chain]', ...a) })
  console.log(`[world] ${chain.applied.length} migrations, restored ${chain.restored}, applied here ${chain.applied.length - chain.restored}, ${((Date.now() - t) / 1000).toFixed(1)} s`)
  return chain.db
}
