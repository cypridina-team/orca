import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { selectRepoByIdForActiveWorkspace } from '@/store/repos/active-workspace-repository'
import {
  aiegressHostAvailable,
  publishAiegressProjectState,
  watchBodyOverlays,
  type AiegressProjectSection
} from './aiegress-host-bridge'

const TAB_STRIP_HEIGHT = 36

function HostedProjectTabs({ active }: { active: boolean }): React.JSX.Element | null {
  const t = useTranslate()
  const repo = useAppStore((s) => selectRepoByIdForActiveWorkspace(s, s.activeRepoId))
  const [section, setSection] = useState<AiegressProjectSection>('workspace')
  const [overlayOpen, setOverlayOpen] = useState(false)
  const hostArea = useRef<HTMLDivElement>(null)
  const shown = active && repo !== null
  const hosted = shown && section !== 'workspace'
  const repoId = repo?.id
  const repoPath = repo?.path
  const repoName = repo?.displayName

  useEffect(() => watchBodyOverlays(setOverlayOpen), [])

  useLayoutEffect(() => {
    const publish = (): void => {
      const box = hosted && !overlayOpen ? hostArea.current?.getBoundingClientRect() : undefined
      publishAiegressProjectState({
        repo:
          shown && repoId && repoPath !== undefined
            ? { id: repoId, path: repoPath, name: repoName ?? '' }
            : null,
        section: shown ? section : 'workspace',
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
  }, [shown, hosted, overlayOpen, section, repoId, repoPath, repoName])

  if (!shown) {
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
