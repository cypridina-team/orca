export type AiegressProjectSection = 'workspace' | 'overview' | 'tasks'

export type AiegressSpaceSection = 'drive' | 'channels' | 'calendar' | 'members' | 'agent'

export type AiegressProjectState = {
  /** Set while the space's shared area is shown instead of a project. */
  space: AiegressSpaceSection | null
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

let spaceOpen = false
const spaceListeners = new Set<() => void>()

export function subscribeAiegressSpace(listener: () => void): () => void {
  spaceListeners.add(listener)
  return () => spaceListeners.delete(listener)
}

export function aiegressSpaceOpen(): boolean {
  return spaceOpen
}

export function setAiegressSpaceOpen(open: boolean): void {
  if (spaceOpen === open) {
    return
  }
  spaceOpen = open
  spaceListeners.forEach((listener) => listener())
}

type SpaceWindow = Window & {
  __AIEGRESS_SPACE__?: { team?: string | null; agentPath?: string; agentError?: string }
}

export function aiegressSpaceAgentPath(): string | undefined {
  return (window as SpaceWindow).__AIEGRESS_SPACE__?.agentPath
}

export function aiegressSpaceAgentError(): string | undefined {
  return (window as SpaceWindow).__AIEGRESS_SPACE__?.agentError
}

/** The host names the space once the account's team is known; undefined until then. */
export function aiegressSpaceTeam(): string | null | undefined {
  return (window as SpaceWindow).__AIEGRESS_SPACE__?.team
}

export function subscribeAiegressSpaceTeam(listener: () => void): () => void {
  window.addEventListener('aiegress:space', listener)
  return () => window.removeEventListener('aiegress:space', listener)
}
