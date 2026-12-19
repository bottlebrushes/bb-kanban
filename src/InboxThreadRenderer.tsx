import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { ThreadCard, type ThreadReorderControls } from "./ThreadCard";
import { memo, useCallback, useMemo } from "react";
import { useInboxEnvironment, useInboxActions, useInboxActivity } from "./InboxContext";
import { sortsActiveByTime, type ActiveSortMode } from "./inbox-layout";
import { DEFAULT_SIDEBAR_SETTINGS } from "./sidebar-settings";
import type { ChildExpansion, ChildExpansionChoice } from "./child-expansion";

type ActiveShelfKind = "pinned" | "inbox";

const NO_CHILDREN: readonly PluginSidebarThread[] = [];

type ReorderControls = (thread: PluginSidebarThread, shelf: ActiveShelfKind) => ThreadReorderControls;

// The wrapper receives stable row inputs. Menu hooks and card rendering stay
// behind this boundary when another shelf expands or collapses.
const InboxThread = memo(function InboxThread({
  thread,
  shelf,
  reorderable,
  showProject,
  compact,
  renameShelf,
  showEnvironment,
  isWoke,
  childExpansion,
  threadReorderControls,
  activeSortMode,
}: {
  thread: PluginSidebarThread;
  shelf: ActiveShelfKind;
  reorderable: boolean;
  showProject: boolean;
  compact: boolean;
  renameShelf: "active" | "working" | "inactive";
  showEnvironment: boolean;
  isWoke: boolean;
  childExpansion: ChildExpansion;
  threadReorderControls: ReorderControls;
  activeSortMode: ActiveSortMode;
}) {
  const { sidebarSettings, lifecycle, childrenByParentId } = useInboxEnvironment();
  const { activeThreadId } = useInboxActivity();
  const { setRenamingShelfLocks } = useInboxActions();
  const settings = sidebarSettings ?? DEFAULT_SIDEBAR_SETTINGS;
  const onRenamingChange = useCallback(
    (editing: boolean) => {
      setRenamingShelfLocks((current) => {
        const next = new Map(current);
        if (editing) next.set(thread.id, renameShelf);
        else next.delete(thread.id);
        return next;
      });
    },
    [thread.id, renameShelf, setRenamingShelfLocks],
  );
  const reorderOff =
    !reorderable ||
    (shelf === "pinned" && thread.pinSortKey == null) ||
    (shelf === "inbox" && sortsActiveByTime(activeSortMode));
  // One controls object per row while its inputs hold, so the memoized card isn't re-rendered for a new object.
  const reorder = useMemo(
    () => (reorderOff ? undefined : threadReorderControls(thread, shelf)),
    [reorderOff, threadReorderControls, thread, shelf],
  );
  return (
    <ThreadCard
      thread={thread}
      showProject={showProject}
      projectIconOnly={renameShelf !== "inactive" && settings.compactProjectIconOnly}
      showEnvironment={showEnvironment}
      isActive={thread.id === activeThreadId}
      isWoke={isWoke}
      canPark={lifecycle.canPark(thread)}
      onRenamingChange={onRenamingChange}
      childThreads={childrenByParentId.get(thread.id) ?? NO_CHILDREN}
      childExpansion={childExpansion}
      reorder={reorder}
      compactWhenWorking={compact || settings.threadDisplay === "compact-working"}
      compactAlways={
        settings.threadDisplay === "compact-all" &&
        !(shelf === "pinned" && settings.keepPinnedThreadsFull) &&
        !(isWoke && settings.keepWokeThreadsFull)
      }
    />
  );
});

export function createInboxThreadRenderer({
  wokeThreadIds,
  childExpansion,
  threadReorderControls,
  activeSortMode,
}: {
  wokeThreadIds: ReadonlySet<string>;
  childExpansion: ReadonlyMap<string, ChildExpansionChoice>;
  threadReorderControls: ReorderControls;
  activeSortMode: ActiveSortMode;
}) {
  return (
    thread: PluginSidebarThread,
    shelf: ActiveShelfKind,
    reorderable = true,
    showProject = true,
    compact = false,
    renameShelf: "active" | "working" | "inactive" = "active",
    showEnvironment = true,
  ) => (
    <InboxThread
      key={thread.id}
      thread={thread}
      shelf={shelf}
      reorderable={reorderable}
      showProject={showProject}
      compact={compact}
      renameShelf={renameShelf}
      showEnvironment={showEnvironment}
      isWoke={wokeThreadIds.has(thread.id)}
      childExpansion={childExpansion.get(thread.id) ?? "auto"}
      threadReorderControls={threadReorderControls}
      activeSortMode={activeSortMode}
    />
  );
}
