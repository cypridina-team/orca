import { ArrowUpRight, Users } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { selectRepoByIdForActiveWorkspace } from '@/store/repos/active-workspace-repository'
import { aiegressHostAvailable, openAiegressCollaboration } from '@/app-shell/aiegress-host-bridge'

function CollaborationLink(): React.JSX.Element {
  const t = useTranslate()
  const repo = useAppStore((s) => selectRepoByIdForActiveWorkspace(s, s.activeRepoId))
  return (
    <button
      type="button"
      onClick={() =>
        openAiegressCollaboration(repo ? { path: repo.path, name: repo.displayName } : null)
      }
      className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium tracking-tight text-worktree-sidebar-foreground/60 transition-colors hover:bg-worktree-sidebar-foreground/8"
    >
      <Users className="size-4 shrink-0 text-worktree-sidebar-foreground/30" strokeWidth={1.75} />
      <span className="min-w-0 flex-1 truncate">
        {t('auto.App.teamCollaboration', 'Team collaboration')}
      </span>
      <ArrowUpRight
        className="size-3.5 shrink-0 text-worktree-sidebar-foreground/30"
        strokeWidth={1.75}
      />
    </button>
  )
}

/** Leaves for the active project's Macro page; shown only inside the AI Egress desktop shell. */
export function AiegressCollaborationLink(): React.JSX.Element | null {
  return aiegressHostAvailable ? <CollaborationLink /> : null
}
