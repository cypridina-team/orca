type HostWindow = Window & {
  webkit?: { messageHandlers?: { aiegressHost?: { postMessage(message: string): void } } }
  /** Path of the repository a Macro project link asked this workspace to open. */
  __AIEGRESS_OPEN_REPOSITORY__?: string
}

const hostWindow: HostWindow | undefined = globalThis.window

const REPOSITORY_REQUEST_EVENT = 'aiegress:open-repository'

/** Present only inside the AI Egress desktop shell, which installs the handler natively. */
export const aiegressHostAvailable = hostWindow?.webkit?.messageHandlers?.aiegressHost !== undefined

/** Leave for Macro: the repository's project page, or Macro's home without a repository. */
export function openAiegressCollaboration(repo: { path: string; name: string } | null): void {
  hostWindow?.webkit?.messageHandlers?.aiegressHost?.postMessage(JSON.stringify({ repo }))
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
