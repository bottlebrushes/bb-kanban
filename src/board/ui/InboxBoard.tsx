import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { useInboxActions, useInboxActivity, useInboxEnvironment } from "../../InboxContext";
import { DEFAULT_SIDEBAR_SETTINGS } from "../../sidebar-settings";
import type { ChildExpansionChoice } from "../../child-expansion";
import { BoardView } from "./BoardView";

/**
 * The board in place of the inbox's shelves, fed from the inbox context so it
 * shares child expansion, settle, and navigation with the list. One selected
 * project shows that project's columns; none or several merge the columns of the projects in view,
 * with pinned projects' cards first in each column. Only the selected
 * projects' cards and threads appear, but a card shows its linked thread
 * from any project.
 */
export function InboxBoard({
  scope,
  threads,
  childExpansion,
}: {
  scope: readonly string[];
  threads: readonly PluginSidebarThread[];
  childExpansion: ReadonlyMap<string, ChildExpansionChoice>;
}) {
  const {
    providerById,
    projectIconRevision,
    projects,
    sidebarSettings,
    lifecycle,
    childrenByParentId,
    pinnedProjects,
  } = useInboxEnvironment();
  const { onNavigate, settleThread, setChildrenOpen } = useInboxActions();
  const { activeThreadId, now } = useInboxActivity();
  return (
    <BoardView
      projectId={scope.length === 1 ? scope[0]! : null}
      threads={threads}
      threadProjectIds={scope}
      pinnedProjectIds={pinnedProjects}
      projects={projects}
      isSettled={(thread) => lifecycle.settledAtFor(thread) !== null}
      activeThreadId={activeThreadId}
      providerById={providerById}
      projectIconRevision={projectIconRevision}
      onNavigate={onNavigate}
      childrenByParent={childrenByParentId}
      childExpansion={childExpansion}
      showRunningChildrenWhenCollapsed={
        sidebarSettings?.showRunningChildrenWhenCollapsed ?? DEFAULT_SIDEBAR_SETTINGS.showRunningChildrenWhenCollapsed
      }
      onSetChildrenOpen={setChildrenOpen}
      now={now}
      onSettleThread={settleThread}
    />
  );
}
