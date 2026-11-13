export type AiegressProjectSection = 'workspace' | 'overview' | 'tasks'

export type AiegressProjectState = {
  repo: { id: string; path: string; name: string } | null
  section: AiegressProjectSection
  /** Viewport rectangle the host may cover with the project's collaboration page. */
  rect: { x: number; y: number; width: number; height: number } | null
}

type HostWindow = Window & {
  webkit?: { messageHandlers?: { aiegressHost?: { postMessage(message: string): void } } }
}

/** Present only inside the AI Egress desktop shell, which installs the handler natively. */
export const aiegressHostAvailable =
  typeof window !== 'undefined' &&
  (window as HostWindow).webkit?.messageHandlers?.aiegressHost !== undefined

let lastSent: string | undefined

export function publishAiegressProjectState(state: AiegressProjectState): void {
  const message = JSON.stringify(state)
  if (message === lastSent) {
    return
  }
  lastSent = message
  ;(window as HostWindow).webkit?.messageHandlers?.aiegressHost?.postMessage(message)
}

// Radix menus, popovers and dialogs portal to body; the host page must not cover them.
const BODY_OVERLAY_SELECTOR =
  ":scope > [data-radix-popper-content-wrapper], :scope > [data-slot$='-overlay'], :scope > [role='dialog']"

export function watchBodyOverlays(onChange: (open: boolean) => void): () => void {
  const body = document.body
  const sync = (): void => onChange(body.querySelector(BODY_OVERLAY_SELECTOR) !== null)
  sync()
  const observer = new MutationObserver(sync)
  observer.observe(body, { childList: true })
  return () => observer.disconnect()
}
