// Agents that work Linear cards outside bb threads (e.g. auto-daniel, from
// Slack on its own sandboxes). Such a card has no thread, so without this it
// reads "Needs agent". The agent's plugin reports its status here through
// `board.v1.externalAgent`, keyed by the card's Linear identifier, and the
// board draws a robot with that status in place of a thread's glyphs. A card
// that has a thread (auto-daniel mirrors its Slack thread into one) lends the
// status to the thread's row too (ui/agent-row-status.tsx).
import type Database from "better-sqlite3";
import { experimental_PluginRpcRefusal, type ExperimentalPluginRpcHandlerContext } from "@get-bb/plugin-sdk";
import type { AgentThread, ExternalAgent } from "../contract";

/** The board's RPC methods for outside agents. */
export interface ExternalAgentRpc {
  /** Store or (with a null status) clear what an outside agent is doing on a card. Plugins only. */
  "board.v1.externalAgent"(
    input: { identifier: string; agent: string; status: ExternalAgent["status"] | null; url?: string },
    context: ExperimentalPluginRpcHandlerContext,
  ): Record<string, never>;
  /** The threads of the cards outside agents report on, with each agent's status. */
  agentThreads(input: Record<string, never>): AgentThread[];
}

interface ExternalAgents {
  rpc: ExternalAgentRpc;
  /** Every card an outside agent reports on, for the board snapshot. */
  list(): ExternalAgent[];
}

export function createExternalAgents(
  db: Database.Database,
  publish: () => void,
  /** Told each card a report changes, so what its thread waits on follows (card-waits.ts). */
  onReport: (identifier: string) => void = () => undefined,
): ExternalAgents {
  const rpc: ExternalAgentRpc = {
    "board.v1.externalAgent"(input, context) {
      if (context.experimental_caller.kind !== "plugin") {
        throw new experimental_PluginRpcRefusal({
          code: "forbidden",
          message: "board.v1.externalAgent is for plugins only",
        });
      }
      const identifier = input.identifier.toUpperCase();
      if (input.status === null) {
        db.prepare("DELETE FROM board_external_agents WHERE identifier = ?").run(identifier);
      } else {
        db.prepare(
          `INSERT INTO board_external_agents (identifier, agent, status, url) VALUES (?, ?, ?, ?)
           ON CONFLICT (identifier) DO UPDATE SET agent = excluded.agent, status = excluded.status, url = excluded.url`,
        ).run(identifier, input.agent, input.status, input.url ?? null);
      }
      publish();
      onReport(identifier);
      return {};
    },
    agentThreads() {
      return db
        .prepare(
          `SELECT c.thread_id AS threadId, a.agent, a.status
           FROM board_external_agents a
           JOIN board_cards c ON c.linear_identifier = a.identifier COLLATE NOCASE
           WHERE c.thread_id IS NOT NULL
           ORDER BY c.thread_id`,
        )
        .all() as AgentThread[];
    },
  };
  return {
    rpc,
    list() {
      return db
        .prepare("SELECT identifier, agent, status, url FROM board_external_agents ORDER BY identifier")
        .all() as ExternalAgent[];
    },
  };
}
