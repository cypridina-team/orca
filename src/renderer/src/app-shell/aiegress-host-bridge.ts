type HostWindow = Window & {
  webkit?: { messageHandlers?: { aiegressHost?: { postMessage(message: string): void } } }
  /** Path of the repository a Macro project link asked this workspace to open. */
  __AIEGRESS_OPEN_REPOSITORY__?: string
}

const REPOSITORY_REQUEST_EVENT = 'aiegress:open-repository'

/** Present only inside the AI Egress desktop shell, which installs the handler natively. */
export const aiegressHostAvailable =
  typeof window !== 'undefined' &&
  (window as HostWindow).webkit?.messageHandlers?.aiegressHost !== undefined

/** Leave for Macro: the repository's project page, or Macro's home without a repository. */
export function openAiegressCollaboration(repo: { path: string; name: string } | null): void {
  ;(window as HostWindow).webkit?.messageHandlers?.aiegressHost?.postMessage(
    JSON.stringify({ repo })
  )
}

/** The host leaves a request before this page listens; each request is taken once. */
export function takeAiegressRepositoryRequest(): string | undefined {
  const host = window as HostWindow
  const path = host.__AIEGRESS_OPEN_REPOSITORY__
  delete host.__AIEGRESS_OPEN_REPOSITORY__
  return path
}

export function subscribeAiegressRepositoryRequest(listener: () => void): () => void {
  window.addEventListener(REPOSITORY_REQUEST_EVENT, listener)
  return () => window.removeEventListener(REPOSITORY_REQUEST_EVENT, listener)
}
