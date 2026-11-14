import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { selectRepoByIdForActiveWorkspace } from '@/store/repos/active-workspace-repository'
import {
  aiegressHostAvailable,
  aiegressSpaceOpen,
  aiegressSpaceTeam,
  aiegressSpaceAgentPath,
  aiegressSpaceAgentError,
  publishAiegressProjectState,
  setAiegressSpaceOpen,
  subscribeAiegressSpace,
  subscribeAiegressSpaceTeam,
  watchBodyOverlays,
  type AiegressProjectSection,
  type AiegressSpaceSection
} from './aiegress-host-bridge'
import { useAiegressSpaceAgent } from './use-aiegress-space-agent'

const TAB_STRIP_HEIGHT = 36

function HostedProjectTabs({ active }: { active: boolean }): React.JSX.Element | null {
  const t = useTranslate()
  const repo = useAppStore((s) => selectRepoByIdForActiveWorkspace(s, s.activeRepoId))
  const activeView = useAppStore((s) => s.activeView)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const spaceOpen = useSyncExternalStore(subscribeAiegressSpace, aiegressSpaceOpen)
  const [section, setSection] = useState<AiegressProjectSection>('workspace')
  const [chosenSpaceSection, setSpaceSection] = useState<AiegressSpaceSection>('drive')
  // A personal space has no channels or members.
  const personal = useSyncExternalStore(subscribeAiegressSpaceTeam, aiegressSpaceTeam) === null
  const spaceSection =
    personal && (chosenSpaceSection === 'channels' || chosenSpaceSection === 'members')
      ? 'drive'
      : chosenSpaceSection
  const agentPath = useSyncExternalStore(subscribeAiegressSpaceTeam, aiegressSpaceAgentPath)
  const agentError = useSyncExternalStore(subscribeAiegressSpaceTeam, aiegressSpaceAgentError)
  const agent = useAiegressSpaceAgent(
    spaceOpen && spaceSection === 'agent',
    agentPath,
    t('auto.App.spaceAgentWorkspace', 'Space agent')
  )
  const [overlayOpen, setOverlayOpen] = useState(false)
  const hostArea = useRef<HTMLDivElement>(null)
  const projectShown = !spaceOpen && active && repo !== null && repo.path !== agentPath
  const hosted =
    (spaceOpen && spaceSection !== 'agent') || (projectShown && section !== 'workspace')
  const repoId = repo?.id
  const repoPath = repo?.path
  const repoName = repo?.displayName

  useEffect(() => watchBodyOverlays(setOverlayOpen), [])

  // Choosing a workspace or another Orca page leaves the space.
  const navigation = `${activeView}\0${activeWorktreeId ?? ''}`
  const lastNavigation = useRef(navigation)
  useEffect(() => {
    if (lastNavigation.current !== navigation) {
      lastNavigation.current = navigation
      if (
        !(
          spaceSection === 'agent' &&
          activeView === 'terminal' &&
          activeWorktreeId === agent.workspaceId.current
        )
      ) {
        setAiegressSpaceOpen(false)
      }
    }
  }, [navigation, spaceSection, activeView, activeWorktreeId, agent.workspaceId])

  useLayoutEffect(() => {
    const publish = (): void => {
      const box = hosted && !overlayOpen ? hostArea.current?.getBoundingClientRect() : undefined
      publishAiegressProjectState({
        space: spaceOpen ? spaceSection : null,
        repo:
          projectShown && repoId && repoPath !== undefined
            ? { id: repoId, path: repoPath, name: repoName ?? '' }
            : null,
        section: projectShown ? section : 'workspace',
        rect:
          box && box.width > 0 && box.height > 0
            ? { x: box.left, y: box.top, width: box.width, height: box.height }
            : null
      })
    }
    publish()
    const element = hostArea.current
    if (!element) {
      return
    }
    const observer = new ResizeObserver(publish)
    observer.observe(element)
    window.addEventListener('resize', publish)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', publish)
    }
  }, [
    spaceOpen,
    spaceSection,
    projectShown,
    hosted,
    overlayOpen,
    section,
    repoId,
    repoPath,
    repoName
  ])

  if (spaceOpen) {
    return (
      <div
        className={
          spaceSection === 'agent' && agent.ready
            ? 'shrink-0 bg-background'
            : 'absolute inset-0 z-20 flex flex-col bg-background'
        }
      >
        <div
          className="flex shrink-0 items-center border-b border-border px-2"
          style={{ height: TAB_STRIP_HEIGHT }}
        >
          <Tabs
            value={spaceSection}
            onValueChange={(next) => setSpaceSection(next as AiegressSpaceSection)}
          >
            <TabsList size="sm">
              <TabsTrigger value="agent">{t('auto.App.spaceAgentTab', 'Agent')}</TabsTrigger>
              <TabsTrigger value="drive">{t('auto.App.a1e9c0d2f6', 'Drive')}</TabsTrigger>
              {personal ? null : (
                <TabsTrigger value="channels">{t('auto.App.a1e9c0d2f7', 'Channels')}</TabsTrigger>
              )}
              <TabsTrigger value="calendar">{t('auto.App.a1e9c0d2f8', 'Calendar')}</TabsTrigger>
              {personal ? null : (
                <TabsTrigger value="members">{t('auto.App.a1e9c0d2f9', 'Members')}</TabsTrigger>
              )}
            </TabsList>
          </Tabs>
        </div>
        {spaceSection === 'agent' ? (
          agent.ready ? null : (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
              <p>
                {agentError ||
                  agent.error ||
                  t('auto.App.spaceAgentPreparing', 'Preparing the space agent…')}
              </p>
              {agent.error ? (
                <Button variant="outline" size="sm" onClick={agent.retry}>
                  {t('common.retry', 'Retry')}
                </Button>
              ) : null}
            </div>
          )
        ) : (
          <div ref={hostArea} className="min-h-0 flex-1" />
        )}
      </div>
    )
  }
  if (!projectShown) {
    return null
  }
  return (
    <>
      <div
        className="flex shrink-0 items-center border-b border-border px-2"
        style={{ height: TAB_STRIP_HEIGHT }}
      >
        <Tabs value={section} onValueChange={(next) => setSection(next as AiegressProjectSection)}>
          <TabsList size="sm">
            <TabsTrigger value="workspace">{t('auto.App.a1e9c0d2f1', 'Workspace')}</TabsTrigger>
            <TabsTrigger value="overview">{t('auto.App.a1e9c0d2f2', 'Overview')}</TabsTrigger>
            <TabsTrigger value="tasks">{t('auto.App.a1e9c0d2f3', 'Tasks')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {hosted ? (
        // The shell draws the project's collaboration page over this area; the workbench stays mounted beneath.
        <div
          ref={hostArea}
          className="absolute inset-x-0 bottom-0 z-20 bg-background"
          style={{ top: TAB_STRIP_HEIGHT }}
        />
      ) : null}
    </>
  )
}

export function AiegressProjectTabs(props: { active: boolean }): React.JSX.Element | null {
  return aiegressHostAvailable ? <HostedProjectTabs {...props} /> : null
}
