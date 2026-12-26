import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (@fontsource: bundled by Vite, no CDN, works offline on GitHub Pages). ONE family is downloaded: Inter, the face of
// everything read and every figure (src/index.css --font-sans). The NAME face (--font-name) is a SYSTEM serif and downloads nothing.
// Weights: 400 words · 500 values · 600 headings · 700 figures and the brass button · 800 the hero figure.
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import './index.css'
import './app/launchLocale' // first: the locale is opened before any screen's module is read
import { ErrorBoundary } from './app/ErrorBoundary'
import { Root } from './app/Root'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* the outer net: a throw anywhere in the app is a plain refusal with a press, never a blank page (app/ErrorBoundary.tsx) */}
    <ErrorBoundary whole>
      <Root />
    </ErrorBoundary>
  </StrictMode>,
)
