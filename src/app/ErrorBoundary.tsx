import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../components/ui'
import { useT } from '../lib/i18n'

// THE ERROR BOUNDARY (2026-12-03, docs/design/ui-review-2026-12-03.md: "Fix regardless of the renewal: the error boundary").
//
// Until now a throw while drawing any screen took the whole tree down: a blank night page, on a live game, with no press on it.
// Two nets, both this one component:
//   · round the shell's page (AppShell's outlet): the top bar and the nav stay alive, so a broken tab is one press from a good one;
//   · round the whole App (main.tsx, `whole`): the last net, for a throw in the shell itself.
// What it draws is a plain refusal and one press. "Try again" draws the page again; a page that throws again says so again.
// A change of `resetKey` (the route) clears a caught error by itself, so pressing another tab is also a way out.

function Refusal({ whole, onRetry }: { whole: boolean; onRetry: () => void }) {
  const t = useT()
  return (
    <div
      role="alert"
      data-testid="error-refusal"
      className={`flex flex-col items-center justify-center gap-4 px-gutter text-center text-ink ${whole ? 'bv-sea h-[100dvh]' : 'h-full'}`}
    >
      <p className="text-t-title">{t('shell.broke')}</p>
      <Button variant="primary" size="lg" onClick={onRetry} data-testid="error-retry">
        {t('common.retry')}
      </Button>
    </div>
  )
}

export class ErrorBoundary extends Component<
  {
    /** The whole glass is this boundary's (the outer net); otherwise it fills the page's slot. */
    whole?: boolean
    /** When this changes, a caught error is forgotten (the shell passes the route). */
    resetKey?: string
    children: ReactNode
  },
  { failed: boolean; key: string | undefined }
> {
  state = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: { resetKey?: string }, state: { failed: boolean; key: string | undefined }) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // the code and the stack go to the console, never on screen (Note.tsx's own rule)
    console.error('[ui] a screen threw', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <Refusal whole={this.props.whole === true} onRetry={() => this.setState({ failed: false })} />
    return this.props.children
  }
}
