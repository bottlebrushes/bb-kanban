import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { childStatusKind, childSubtree, type ThreadWorking } from "./child-status";

/**
 * What a parent's child rows do. "auto" until its badge is clicked: folded,
 * but children with a status to report stay in view when the setting asks.
 * A click then chooses "expanded" (every child) or "collapsed" (none but the
 * path to the open thread), and that choice holds while children start work.
 */
export type ChildExpansion = "auto" | "expanded" | "collapsed";
export type ChildExpansionChoice = Exclude<ChildExpansion, "auto">;

/**
 * Children retained while folded, including paths to visible descendants.
 * With `showAttentionChildren`, a child also earns a row for anything with a
 * status to report (failed, waiting on the user, finished but unread, or
 * still working). Read and idle children fold away; so does any indicator bb
 * ships later, until it is given a kind. This is the same set the badge
 * counts, so the rows and the badge never disagree.
 */
export function collapsedChildThreads(
  threads: readonly PluginSidebarThread[],
  childrenByParent: ReadonlyMap<string, readonly PluginSidebarThread[]>,
  activeThreadId: string | null | undefined,
  showAttentionChildren: boolean,
  isWorking: ThreadWorking,
): PluginSidebarThread[] {
  return threads.filter((child) => {
    if (child.isArchived) return false;
    return childSubtree([child], childrenByParent).some(
      (descendant) =>
        descendant.id === activeThreadId || (showAttentionChildren && childStatusKind(descendant, isWorking) !== null),
    );
  });
}

interface ChildDisclosureState {
  /** Every child shows. */
  expanded: boolean;
  /** While not expanded, children with a status to report still show. */
  showAttentionChildren: boolean;
  /**
   * What the chevron says and its click reverses. Rows kept only on the way
   * to the open thread do not count, so a click on an open badge always
   * hides the rows it can hide.
   */
  open: boolean;
}

export function childDisclosure(
  expansion: ChildExpansion,
  threads: readonly PluginSidebarThread[],
  childrenByParent: ReadonlyMap<string, readonly PluginSidebarThread[]>,
  showAttentionWhenFolded: boolean,
  isWorking: ThreadWorking,
): ChildDisclosureState {
  const expanded = expansion === "expanded";
  const showAttentionChildren = showAttentionWhenFolded && expansion === "auto";
  return {
    expanded,
    showAttentionChildren,
    open:
      expanded ||
      (showAttentionChildren && collapsedChildThreads(threads, childrenByParent, null, true, isWorking).length > 0),
  };
}

/** Whether a parent draws any child rows, counting the path to the open thread. */
export function showsChildRows(
  state: ChildDisclosureState,
  threads: readonly PluginSidebarThread[],
  childrenByParent: ReadonlyMap<string, readonly PluginSidebarThread[]>,
  activeThreadId: string | null,
  isWorking: ThreadWorking,
): boolean {
  return state.expanded
    ? threads.length > 0
    : collapsedChildThreads(threads, childrenByParent, activeThreadId, state.showAttentionChildren, isWorking).length >
        0;
}
