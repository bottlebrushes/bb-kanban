// A thread whose card an outside agent works (server/external-agents.ts) shows
// that work in bb's thread lists. While the agent reports "working", the row
// gets a running status: bb draws its working glyph and the sidebar files the
// thread with working threads, instead of it reading as finished and waiting
// for you between the agent's messages. "waiting" (the agent needs a person,
// e.g. an approval) and "failed" say so on the row; no report clears it.
//
// Only a content script gets the host's row-status setter, and only React
// code gets rpc and realtime, so the two halves meet here: the content script
// hands over the setter, the app overlay reads which threads to mark.
import { useCallback, useEffect } from "react";
import {
  useRealtime,
  useRpc,
  type PluginContentScriptContext,
  type PluginSidebarThreadRowStatus,
} from "@get-bb/plugin-sdk/app";
import type { AgentThread, boardRpcContract } from "../contract";
import { BOARD_CHANNEL } from "../model";

type SetRowStatus = NonNullable<PluginContentScriptContext["experimental_setThreadRowStatus"]>;

let setRowStatus: SetRowStatus | null = null;
/** The row status each marked thread should show. */
let wanted = new Map<string, PluginSidebarThreadRowStatus>();
/** The label the host was last given for each thread it shows a status on. */
let shown = new Map<string, string>();

/** What a thread's row shows for its agent's report. */
function rowStatusOf(row: AgentThread): PluginSidebarThreadRowStatus {
  switch (row.status) {
    case "working":
      return { icon: "Bot", label: `${row.agent} is working`, tone: "running" };
    case "waiting":
      return { icon: "Bot", label: `${row.agent} needs you`, tone: "default" };
    case "failed":
      return { icon: "Bot", label: `${row.agent} failed`, tone: "error" };
  }
}

/** The row status of each thread an agent reports on; threads not listed show none. */
export function agentRowStatuses(rows: readonly AgentThread[]): Map<string, PluginSidebarThreadRowStatus> {
  return new Map(rows.map((row) => [row.threadId, rowStatusOf(row)]));
}

function apply() {
  if (!setRowStatus) return;
  for (const threadId of [...shown.keys()]) {
    if (wanted.has(threadId)) continue;
    setRowStatus(threadId, null);
    shown.delete(threadId);
  }
  for (const [threadId, status] of wanted) {
    if (shown.get(threadId) === status.label) continue;
    setRowStatus(threadId, status);
    shown.set(threadId, status.label);
  }
}

/** The content script: takes the setter, and lets go of it when the frontend generation ends. */
export function mountAgentRowStatus(context: PluginContentScriptContext) {
  setRowStatus = context.experimental_setThreadRowStatus ?? null;
  shown = new Map();
  apply();
  return () => {
    // The host clears this generation's statuses itself.
    setRowStatus = null;
    shown = new Map();
  };
}

/** The app overlay: reads the marks on load and on every board change; draws nothing. */
export function AgentRowStatus() {
  const rpc = useRpc<typeof boardRpcContract>();
  const refetch = useCallback(() => {
    rpc.call("agentThreads", {}).then(
      (rows) => {
        wanted = agentRowStatuses(rows);
        apply();
      },
      // A failed read keeps the last marks; the next board change reads again.
      () => undefined,
    );
  }, [rpc]);
  useEffect(refetch, [refetch]);
  useRealtime(BOARD_CHANNEL, refetch);
  return null;
}
