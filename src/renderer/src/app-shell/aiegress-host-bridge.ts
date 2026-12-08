import { useSyncExternalStore } from 'react'

export type AiegressFullscreenState = {
  active: boolean
  badgeCount: number
}

type HostWindow = Window & {
  webkit?: { messageHandlers?: { aiegressHost?: { postMessage(message: string): void } } }
  /** Path of the repository a Macro project link asked this workspace to open. */
  __AIEGRESS_OPEN_REPOSITORY__?: string
  /** Set by the AI Egress desktop host when Orca occupies the full host window. */
  __AIEGRESS_FULLSCREEN__?: Partial<AiegressFullscreenState>
}

const hostWindow: HostWindow | undefined = globalThis.window

const REPOSITORY_REQUEST_EVENT = 'aiegress:open-repository'
const FULLSCREEN_CHANGE_EVENT = 'aiegress:fullscreen-change'

/** Present only inside the AI Egress desktop shell, which installs the handler natively. */
export const aiegressHostAvailable = hostWindow?.webkit?.messageHandlers?.aiegressHost !== undefined

/** Leave for Macro: the repository's project page, or Macro's home without a repository. */
export function openAiegressCollaboration(repo: { path: string; name: string } | null): void {
  hostWindow?.webkit?.messageHandlers?.aiegressHost?.postMessage(JSON.stringify({ repo }))
}

/** Return from full-window Orca mode to the AI Egress navigation shell. */
export function exitAiegressFullscreen(): void {
  hostWindow?.webkit?.messageHandlers?.aiegressHost?.postMessage(
    JSON.stringify({ action: 'exitFullscreen' })
  )
}

let cachedFullscreenState: AiegressFullscreenState = { active: false, badgeCount: 0 }

export function getAiegressFullscreenState(): AiegressFullscreenState {
  const raw = hostWindow?.__AIEGRESS_FULLSCREEN__
  const active = aiegressHostAvailable && raw?.active === true
  const badgeCount = active && typeof raw?.badgeCount === 'number' && raw.badgeCount > 0
    ? Math.floor(raw.badgeCount)
    : 0
  if (cachedFullscreenState.active !== active || cachedFullscreenState.badgeCount !== badgeCount) {
    cachedFullscreenState = { active, badgeCount }
  }
  return cachedFullscreenState
}

export function subscribeAiegressFullscreenState(listener: () => void): () => void {
  if (!hostWindow) return () => {}
  const onChange = (): void => {
    getAiegressFullscreenState()
    listener()
  }
  hostWindow.addEventListener(FULLSCREEN_CHANGE_EVENT, onChange)
  return () => hostWindow.removeEventListener(FULLSCREEN_CHANGE_EVENT, onChange)
}

export function useAiegressFullscreenState(): AiegressFullscreenState {
  return useSyncExternalStore(
    subscribeAiegressFullscreenState,
    getAiegressFullscreenState,
    () => cachedFullscreenState
  )
}

// Forward Cmd/Ctrl+Shift+F while focus is inside the embedded Orca WebView so users can exit fullscreen by keyboard.
if (aiegressHostAvailable && hostWindow) {
  hostWindow.addEventListener('keydown', (event: KeyboardEvent) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.shiftKey &&
      !event.altKey &&
      event.key.toLowerCase() === 'f' &&
      getAiegressFullscreenState().active
    ) {
      event.preventDefault()
      exitAiegressFullscreen()
    }
  })

  // Allow dragging the host window from Orca's titlebar whitespace when Orca fills the full window.
  hostWindow.addEventListener('mousedown', (event: MouseEvent) => {
    if (event.button !== 0 || event.detail > 1 || !getAiegressFullscreenState().active) return
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    if (target.closest('button, a, input, textarea, select, [role="button"], [role="tab"], [role="menuitem"]')) {
      return
    }
    const header = target.closest('.titlebar-traffic-light-pad, .sidebar-header, .titlebar-left-floating, .right-sidebar-header-drag')
    const inTopStrip = event.clientY <= 40 && header !== null
    if (inTopStrip) {
      hostWindow.webkit?.messageHandlers?.aiegressHost?.postMessage(
        JSON.stringify({ action: 'startDrag' })
      )
    }
  })
}

/** The host leaves a request before this page listens; each request is taken once. */
export function takeAiegressRepositoryRequest(): string | undefined {
  const path = hostWindow?.__AIEGRESS_OPEN_REPOSITORY__
  delete hostWindow?.__AIEGRESS_OPEN_REPOSITORY__
  return path
}

export function subscribeAiegressRepositoryRequest(listener: () => void): () => void {
  window.addEventListener(REPOSITORY_REQUEST_EVENT, listener)
  return () => window.removeEventListener(REPOSITORY_REQUEST_EVENT, listener)
}
