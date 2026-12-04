import { ChoiceRows, Hint } from '../components/ui'
import { useT } from '../lib/i18n'
import { HullCountry } from './HullCountry'
import { useWorld } from './worldStore'

// THE COUNTRY PICKER (0143, owner 2026-10-17: like Uncharted Waters, a company belongs to a country
// and can change it). Since GP1 (0187, docs/GREAT_POWERS.md) it offers the great powers only; since W16 (0338)
// that is `joinable` as the server serves it in `snapshot.nations` - the ten, and the pirates only when the owner sets
// pirates_joinable. The thirteen local rulers, and the pirates until then, are never a choice (cmd.found_house /
// cmd.change_country refuse them, E_MINOR_POWER). `great` stays the Codex's word for a power; it is not this list. Alphabetical,
// the flag and the name through HullCountry, as the paper's own choice rows (the renewal, 2026-12-04: `ChoiceRows`, two to a
// line, three from the desk; it was a grid of boxed tiles). Two callers: Start your company
// (SignTheBook) and Profile's change of country. It chooses; the server decides (cmd.found_house,
// cmd.change_country) and its refusal is printed by the caller.
/** THE COUNTRIES AS ONE CHOICE, drawn once: the picker below (the world's own list) and the restart form (the list its card
 *  serves) both draw this. Alphabetical order is the caller's; a press only selects. */
export function NationChoice({
  codes,
  value,
  onChange,
  label,
  prefix = 'nation',
  ...rest
}: {
  codes: readonly string[]
  value: string
  onChange: (code: string) => void
  /** Names the set for assistive tech. Not painted. */
  label: string
  /** Each row's test id is `<prefix>-<code>`. */
  prefix?: string
} & { 'data-testid'?: string }) {
  return (
    <ChoiceRows
      label={label}
      value={value}
      onChange={onChange}
      grid
      rows={codes.map((code) => ({ value: code, label: <HullCountry nation={code} />, testid: `${prefix}-${code}` }))}
      {...rest}
    />
  )
}

export function NationPicker({
  value,
  onChange,
  label,
  founding = false,
}: {
  value: string
  onChange: (code: string) => void
  /** Names the set for assistive tech. Not painted. */
  label: string
  /** Start your company: the countries a NEW company may choose (`foundable`, 0512: Europe). Else any it may change to. */
  founding?: boolean
}) {
  const t = useT()
  const nationByCode = useWorld((s) => s.nationByCode)
  const nations = Object.values(nationByCode)
    .filter((n) => (founding ? n.foundable : n.joinable))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <NationChoice codes={nations.map((n) => n.code)} value={value} onChange={onChange} label={label} data-testid="nation-picker" />
      {/* WHAT THE SKULL COSTS (0380), said before she picks: the pirate power is at war with every country (public.power_relations), so every
          crown port prices her at the war rate, and no pirate home keeps a yard. The server names the power (`pirate`); the words are one line. */}
      {nationByCode[value]?.pirate && (
        <Hint className="mt-2" data-testid="nation-skull">
          {t('found.skull')}
        </Hint>
      )}
    </>
  )
}
