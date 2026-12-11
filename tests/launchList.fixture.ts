import { test } from '@playwright/test'
import { shown, type LaunchPart } from '../src/app/launchList'

// THE LAUNCH LIST, READ BY THE SPECS (owner row 410; src/app/launchList.ts): a spec (or one test of it) about a part the launch list
// hides is skipped while it is hidden, and runs again the day its part is shown. Nothing is deleted. Call it at a file's top level,
// inside a describe, or inside a test.
export function hiddenAtLaunch(...parts: LaunchPart[]): void {
  const hidden = parts.filter((p) => !shown(p))
  test.skip(hidden.length > 0, `hidden by the launch list (src/app/launchList.ts, owner row 410): ${hidden.join(', ')}`)
}
