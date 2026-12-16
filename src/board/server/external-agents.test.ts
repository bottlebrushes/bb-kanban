import Database from "better-sqlite3";
import { createFakePluginHost, makeThreadResponse } from "@get-bb/plugin-sdk/testing";
import { afterEach, describe, expect, it } from "vitest";
import plugin from "../../server";
import type { BoardSnapshot } from "../contract";
import { BOARD_CHANNEL } from "../model";
import { createExternalAgents } from "./external-agents";
import { BOARD_MIGRATIONS } from "./migrations";
import { BoardStore } from "./store";

const METHOD = "board.v1.externalAgent";
const FROM_PLUGIN = { experimental_caller: { kind: "plugin", pluginId: "auto-daniel" } } as const;

describe("board.v1.externalAgent", () => {
  const disposers: Array<() => Promise<void>> = [];
  afterEach(async () => {
    while (disposers.length) await disposers.pop()!();
  });

  async function load() {
    // A reload keeps only these options, so everything the board reads is passed here.
    const { bb, harness } = createFakePluginHost({
      pluginId: "bb-sidebar",
      sdk: {
        projects: {
          list: async () => [
            {
              id: "p",
              name: "App",
              kind: "standard" as const,
              gitRemoteUrl: null,
              createdAt: 1,
              updatedAt: 1,
              sources: [],
            },
          ],
        },
        threads: {
          list: async () => [],
          get: async ({ threadId }: { threadId: string }) => makeThreadResponse({ id: threadId, projectId: "p" }),
        },
      },
    });
    await plugin(bb);
    disposers.push(() => harness.lifecycle.dispose());
    return harness;
  }
  const agentsOf = async (harness: { behavior: { callRpc(method: string, input: unknown): Promise<unknown> } }) =>
    ((await harness.behavior.callRpc("getBoard", {})) as BoardSnapshot).externalAgents;

  it("stores a plugin's report by Linear identifier, replaces it, clears it with null, and tells the board", async () => {
    const harness = await load();
    const signals = () =>
      harness.inspection.realtimeSignals.filter((signal) => signal.channel === BOARD_CHANNEL).length;
    const before = signals();
    await expect(
      harness.behavior.callRpc(
        METHOD,
        { identifier: "tra-4198", agent: "auto-daniel", status: "working", url: "https://slack.example/p1" },
        FROM_PLUGIN,
      ),
    ).resolves.toEqual({});
    expect(await agentsOf(harness)).toEqual([
      { identifier: "TRA-4198", agent: "auto-daniel", status: "working", url: "https://slack.example/p1" },
    ]);
    expect(signals()).toBe(before + 1);

    await harness.behavior.callRpc(
      METHOD,
      { identifier: "TRA-4198", agent: "auto-daniel", status: "waiting" },
      FROM_PLUGIN,
    );
    expect(await agentsOf(harness)).toEqual([
      { identifier: "TRA-4198", agent: "auto-daniel", status: "waiting", url: null },
    ]);

    await harness.behavior.callRpc(METHOD, { identifier: "TRA-4198", agent: "auto-daniel", status: null }, FROM_PLUGIN);
    expect(await agentsOf(harness)).toEqual([]);
    expect(signals()).toBe(before + 3);
  });

  it("keeps reports across a reload", async () => {
    const harness = await load();
    await harness.behavior.callRpc(
      METHOD,
      { identifier: "TRA-1", agent: "auto-daniel", status: "failed" },
      FROM_PLUGIN,
    );
    const reloaded = (await harness.lifecycle.reload(plugin)).harness;
    disposers.push(() => reloaded.lifecycle.dispose());
    expect(await agentsOf(reloaded)).toEqual([
      { identifier: "TRA-1", agent: "auto-daniel", status: "failed", url: null },
    ]);
  });

  it("refuses callers that are not plugins, and links that are not http(s)", async () => {
    const harness = await load();
    await expect(
      harness.behavior.callRpc(METHOD, { identifier: "TRA-1", agent: "auto-daniel", status: "working" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      harness.behavior.callRpc(
        METHOD,
        { identifier: "TRA-1", agent: "auto-daniel", status: "working", url: "javascript:alert(1)" },
        FROM_PLUGIN,
      ),
    ).rejects.toThrow();
    expect(await agentsOf(harness)).toEqual([]);
  });
});

describe("agentThreads", () => {
  function board() {
    const db = new Database(":memory:");
    for (const statement of BOARD_MIGRATIONS) db.exec(statement);
    const store = new BoardStore(db, () => 1_000_000);
    const columnId = store.ensureColumns("p")[0]!.id;
    const card = (identifier: string, threadId: string | null) =>
      store.insertCard({
        projectId: "p",
        columnId,
        title: identifier,
        threadId,
        linear: { issueId: `issue-${identifier}`, identifier, url: `https://linear.app/x/${identifier}` },
      });
    return { agents: createExternalAgents(db, () => undefined), card };
  }
  const fromPlugin = { ...FROM_PLUGIN, experimental_signal: new AbortController().signal };
  const report = (identifier: string, status: "working" | "waiting" | "failed" | null) => ({
    identifier,
    agent: "auto-daniel",
    status,
  });

  it("lists the thread of each card an agent reports on, by its Linear identifier, and drops cleared reports", () => {
    const { agents, card } = board();
    card("TRA-1", "thr_one");
    card("TRA-2", "thr_two");
    card("TRA-3", null);
    agents.rpc["board.v1.externalAgent"](report("tra-1", "working"), fromPlugin);
    agents.rpc["board.v1.externalAgent"](report("TRA-2", "waiting"), fromPlugin);
    agents.rpc["board.v1.externalAgent"](report("TRA-3", "working"), fromPlugin);
    expect(agents.rpc.agentThreads({})).toEqual([
      { threadId: "thr_one", agent: "auto-daniel", status: "working" },
      { threadId: "thr_two", agent: "auto-daniel", status: "waiting" },
    ]);

    agents.rpc["board.v1.externalAgent"](report("TRA-1", null), fromPlugin);
    expect(agents.rpc.agentThreads({})).toEqual([{ threadId: "thr_two", agent: "auto-daniel", status: "waiting" }]);
  });
});
