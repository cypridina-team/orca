import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { getRepoExecutionHostId } from '../../../shared/execution-host/execution-host'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { activateAndRevealWorktreeWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import {
  aiegressHostAvailable,
  subscribeAiegressRepositoryRequest,
  takeAiegressRepositoryRequest
} from './aiegress-host-bridge'

async function openRepository(path: string): Promise<void> {
  const state = useAppStore.getState()
  const repo = state.repos.find((entry) => entry.path === path)
  // A repository that left this workspace is not added back on a link's behalf.
  if (!repo || repo.id === state.activeRepoId) {
    return
  }
  const executionHostId = getRepoExecutionHostId(repo)
  await state.fetchWorktrees(repo.id, { executionHostId })
  const worktree = selectWorktreesByRepo(useAppStore.getState())[repo.id]?.find(
    (entry) => entry.hostId === executionHostId
  )
  if (worktree) {
    activateAndRevealWorktreeWithOutcome(worktree.id, { executionHostId })
  }
}

/** Open the repository a Macro project link names, inside the AI Egress desktop shell. */
export function useAiegressOpenRepository(): void {
  useEffect(() => {
    if (!aiegressHostAvailable) {
      return
    }
    const open = (): void => {
      const path = takeAiegressRepositoryRequest()
      if (path) {
        void openRepository(path).catch((error: unknown) =>
          console.warn('[aiegress] Could not open the linked repository', error)
        )
      }
    }
    open()
    return subscribeAiegressRepositoryRequest(open)
  }, [])
}
