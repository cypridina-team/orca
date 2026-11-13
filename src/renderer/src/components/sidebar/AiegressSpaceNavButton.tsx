import { useSyncExternalStore } from 'react'
import { Building2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslate } from '@/i18n/use-translate'
import {
  aiegressHostAvailable,
  aiegressSpaceOpen,
  aiegressSpaceTeam,
  setAiegressSpaceOpen,
  subscribeAiegressSpace,
  subscribeAiegressSpaceTeam
} from '@/app-shell/aiegress-host-bridge'

function SpaceNavButton(): React.JSX.Element {
  const t = useTranslate()
  const open = useSyncExternalStore(subscribeAiegressSpace, aiegressSpaceOpen)
  const team = useSyncExternalStore(subscribeAiegressSpaceTeam, aiegressSpaceTeam)
  return (
    <button
      type="button"
      data-aiegress-space
      aria-pressed={open}
      onClick={() => setAiegressSpaceOpen(!open)}
      className={cn(
        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium tracking-tight transition-colors',
        open
          ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
          : 'text-worktree-sidebar-foreground/60 hover:bg-worktree-sidebar-foreground/8'
      )}
    >
      <Building2
        className={cn('size-4 shrink-0', !open && 'text-worktree-sidebar-foreground/30')}
        strokeWidth={open ? 2.25 : 1.75}
      />
      <span className="min-w-0 flex-1 truncate">
        {team ??
          (team === null
            ? t('auto.App.a1e9c0d2fa', 'Personal space')
            : t('auto.App.a1e9c0d2f5', 'Space'))}
      </span>
    </button>
  )
}

/** The shared area above projects, shown only inside the AI Egress desktop shell. */
export function AiegressSpaceNavButton(): React.JSX.Element | null {
  return aiegressHostAvailable ? <SpaceNavButton /> : null
}
