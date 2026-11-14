import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import { getRepoExecutionHostId } from '../../../shared/execution-host'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { activateAndRevealWorktreeWithOutcome } from '@/lib/workspace/activation/worktree-activation'

export function useAiegressSpaceAgent(open: boolean, path: string | undefined, name: string) {
  const workspaceId = useRef<string | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setReady(false)
    setError(null)
    if (!open || !path) {
      return
    }
    let cancelled = false
    const activate = async (): Promise<void> => {
      const state = useAppStore.getState()
      const repo =
        state.repos.find((entry) => entry.path === path && entry.kind === 'folder') ??
        (await state.addRepoPath(path, 'folder', {
          runtimeEnvironmentId: null,
          displayName: name
        }))
      if (!repo) {
        throw new Error('The space agent folder could not be opened.')
      }
      const executionHostId = getRepoExecutionHostId(repo)
      await useAppStore.getState().fetchWorktrees(repo.id, { executionHostId })
      const worktree = selectWorktreesByRepo(useAppStore.getState())[repo.id]?.find(
        (entry) => entry.hostId === executionHostId
      )
      if (!worktree) {
        throw new Error('The space agent workspace is unavailable.')
      }
      if (cancelled) {
        return
      }
      workspaceId.current = worktree.id
      const outcome = activateAndRevealWorktreeWithOutcome(worktree.id, {
        executionHostId,
        revealInSidebar: false,
        clearSidebarFilters: false,
        agent: null
      })
      if ('refused' in outcome) {
        throw new Error('The space agent workspace could not be opened.')
      }
      setReady(true)
    }
    void activate().catch((reason: unknown) => {
      if (!cancelled) {
        setError(reason instanceof Error ? reason.message : String(reason))
      }
    })
    return () => {
      cancelled = true
    }
  }, [open, path, name, attempt])

  return { workspaceId, ready, error, retry: () => setAttempt((value) => value + 1) }
}
