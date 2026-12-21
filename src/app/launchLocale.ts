import { openLocale } from '../lib/i18n'
import { shown } from './launchList'

// THE LOCALE IS OPENED BY THE LAUNCH LIST (launchList.ts `language`; lib/i18n/locale.ts `openLocale`). Imported by main.tsx BEFORE
// the app, so the locale is set before any screen's module reads a word. While the language switch is hidden the game is English to
// every browser: a Korean one was given a half-Korean game with no way to switch (the Korean dictionary is not whole).
openLocale(shown('language'))
