import { useSyncExternalStore } from 'react'
import type { UpdateStatus } from '../../../shared/updater/update-status-types'

export type AiegressFullscreenState = {
  active: boolean
  badgeCount: number
}

export type AiegressOrcaUpdaterSnapshot = {
  state: 'idle' | 'checking' | 'not-available' | 'available' | 'downloading' | 'downloaded' | 'error'
  currentVersion?: string | null
  currentCommit?: string | null
  version?: string | null
  commit?: string | null
  percent?: number | null
  installing?: boolean
  userInitiated?: boolean
  message?: string | null
  retryable?: boolean
}

type HostWindow = Window & {
  webkit?: { messageHandlers?: { aiegressHost?: { postMessage(message: string): void } } }
  /** Path of the repository a Macro project link asked this workspace to open. */
  __AIEGRESS_OPEN_REPOSITORY__?: string
  /** Set by the AI Egress desktop host when Orca occupies the full host window. */
  __AIEGRESS_FULLSCREEN__?: Partial<AiegressFullscreenState>
  /** Live Orca runtime updater state pushed by the AI Egress desktop host. */
  __AIEGRESS_ORCA_UPDATER__?: AiegressOrcaUpdaterSnapshot
}

const hostWindow: HostWindow | undefined = globalThis.window

const REPOSITORY_REQUEST_EVENT = 'aiegress:open-repository'
const FULLSCREEN_CHANGE_EVENT = 'aiegress:fullscreen-change'
const UPDATER_CHANGE_EVENT = 'aiegress:orca-updater-change'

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

function mapHostUpdaterStatus(raw: AiegressOrcaUpdaterSnapshot | undefined): UpdateStatus {
  if (!aiegressHostAvailable || !raw) {
    return { state: 'idle' }
  }
  const version = typeof raw.version === 'string' && raw.version.length > 0 ? raw.version : ''
  const userInitiated = raw.userInitiated === true
  switch (raw.state) {
    case 'checking':
      return { state: 'checking', userInitiated }
    case 'not-available':
      return { state: 'not-available', userInitiated }
    case 'available':
      return version
        ? { state: 'available', version, changelog: null }
        : { state: 'idle' }
    case 'downloading':
      return version
        ? {
            state: 'downloading',
            version,
            percent: typeof raw.percent === 'number' ? raw.percent : 0,
            automaticDownload: !userInitiated
          }
        : { state: 'idle' }
    case 'downloaded':
      return version
        ? {
            state: 'downloaded',
            version,
            installing: raw.installing === true
          }
        : { state: 'idle' }
    case 'error':
      return {
        state: 'error',
        message: raw.message || 'Orca runtime update failed.',
        ...(version ? { version } : {}),
        retryable: raw.retryable !== false,
        userInitiated
      }
    default:
      return { state: 'idle' }
  }
}

export function getAiegressUpdaterVersion(): string {
  const version = hostWindow?.__AIEGRESS_ORCA_UPDATER__?.currentVersion
  return typeof version === 'string' && version.length > 0 ? version : 'web'
}

export function resolveAiegressUpdaterVersion(): Promise<string> {
  const current = getAiegressUpdaterVersion()
  if (current !== 'web' || !aiegressHostAvailable || !hostWindow) {
    return Promise.resolve(current)
  }
  return new Promise((resolve) => {
    const done = (): void => {
      hostWindow.removeEventListener(UPDATER_CHANGE_EVENT, onChange)
      window.clearTimeout(timer)
      resolve(getAiegressUpdaterVersion())
    }
    const onChange = (): void => {
      if (getAiegressUpdaterVersion() !== 'web') {
        done()
      }
    }
    const timer = window.setTimeout(done, 1500)
    hostWindow.addEventListener(UPDATER_CHANGE_EVENT, onChange)
    notifyAiegressUpdaterReady()
  })
}

export function getAiegressUpdaterStatus(): UpdateStatus {
  return mapHostUpdaterStatus(hostWindow?.__AIEGRESS_ORCA_UPDATER__)
}

export function subscribeAiegressUpdaterStatus(
  listener: (status: UpdateStatus) => void
): () => void {
  if (!aiegressHostAvailable || !hostWindow) {
    return () => {}
  }
  const onChange = (): void => {
    listener(getAiegressUpdaterStatus())
  }
  hostWindow.addEventListener(UPDATER_CHANGE_EVENT, onChange)
  return () => hostWindow.removeEventListener(UPDATER_CHANGE_EVENT, onChange)
}

function postUpdaterAction(action: 'updaterReady' | 'updaterCheck' | 'updaterDownload' | 'updaterApply'): void {
  hostWindow?.webkit?.messageHandlers?.aiegressHost?.postMessage(JSON.stringify({ action }))
}

let updaterReadyNotified = false

export function notifyAiegressUpdaterReady(): void {
  if (!aiegressHostAvailable || updaterReadyNotified) return
  updaterReadyNotified = true
  postUpdaterAction('updaterReady')
}

export function requestAiegressUpdaterCheck(): void {
  if (aiegressHostAvailable) postUpdaterAction('updaterCheck')
}

export function requestAiegressUpdaterDownload(): void {
  if (aiegressHostAvailable) postUpdaterAction('updaterDownload')
}

export function requestAiegressUpdaterApply(): void {
  if (aiegressHostAvailable) postUpdaterAction('updaterApply')
}
