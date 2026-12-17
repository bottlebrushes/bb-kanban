// A card's thread may have spawned child threads that work on their own
// cards. Moving the parent card to a shipped column archives the parent's
// thread, and bb archives a thread's children with it, so a parent card must
// not reach Done while any thread below its thread still works (TRA-4498).
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { ChildCardState } from "./done-guard";
import type { BoardStore } from "./store";

export type BoardThread = Awaited<ReturnType<BbPluginApi["sdk"]["threads"]["get"]>>;

export const isThreadWorking = (thread: BoardThread) =>
  thread.status === "active" ||
  thread.status === "pending" ||
  thread.status === "starting" ||
  thread.status === "stopping" ||
  ("hasPendingInteraction" in thread && thread.hasPendingInteraction) ||
  !["idle", "error"].includes(thread.runtime.displayStatus);

/** A thread below a card's thread that is not finished: running, or holding a card not Done or Canceled. */
interface OpenChildThread {
  threadId: string;
  /** The child's card as the Done refusal lists it. */
  state: ChildCardState;
}

export function createChildThreads(bb: BbPluginApi, store: BoardStore) {
  /** Every unarchived thread below `threadId`, at any depth, that still works. */
  async function openChildThreads(threadId: string): Promise<OpenChildThread[]> {
    const { threads } = await bb.sdk.threads.experimental_listDescendants({ threadIds: [threadId] });
    const ids = threads[0]?.descendantIds ?? [];
    const rows = await Promise.all(
      ids.map(async (id) => {
        const thread = await bb.sdk.threads.get({ threadId: id });
        if (thread.archivedAt !== null) return null;
        const card = store.cardByThread(id);
        const column = card ? store.column(card.column_id) : null;
        const working = isThreadWorking(thread);
        if (!working && (!column || column.category === "completed" || column.category === "canceled")) return null;
        const state: ChildCardState = {
          ref: card ? (card.linear_identifier ?? card.id) : "(no card)",
          title: card?.title ?? thread.title ?? id,
          columnName: column ? (working ? `${column.name}, thread working` : column.name) : "thread working",
          // A thread still running keeps its parent open even when its own card is already closed.
          category: working || !column ? "started" : column.category,
          threadId: id,
        };
        return { threadId: id, state };
      }),
    );
    return rows.filter((row): row is OpenChildThread => row !== null);
  }

  /**
   * Before a shipped card's thread is archived: move every direct child that
   * is open, or has an open thread below it, up to the archived thread's own
   * parent (or to the top level), so bb's archive cascade leaves it working.
   * Returns the children moved.
   */
  async function detachOpenChildren(threadId: string, parentThreadId: string | null): Promise<string[]> {
    const open = new Set((await openChildThreads(threadId)).map((child) => child.threadId));
    if (!open.size) return [];
    const children = (await bb.sdk.threads.list({ parentThreadId: threadId, archived: false, includeHidden: true }))
      .map((thread) => thread.id)
      .filter((id) => id !== threadId);
    if (!children.length) return [];
    const { threads } = await bb.sdk.threads.experimental_listDescendants({ threadIds: children });
    const below = new Map(threads.map((row) => [row.threadId, row.descendantIds]));
    const moved: string[] = [];
    for (const child of children) {
      if (!open.has(child) && !(below.get(child) ?? []).some((id) => open.has(id))) continue;
      await bb.sdk.threads.update({ threadId: child, parentThreadId });
      moved.push(child);
    }
    return moved;
  }

  return { openChildThreads, detachOpenChildren };
}
