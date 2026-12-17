import { createFakePluginHost, makeThreadResponse } from "@get-bb/plugin-sdk/testing";
import { afterEach, describe, expect, it } from "vitest";
import plugin from "../../server";
import type { BoardCard, BoardSnapshot } from "../contract";

describe("Done guard over a card thread's child threads", () => {
  const disposers: Array<() => Promise<void>> = [];
  afterEach(async () => {
    while (disposers.length) await disposers.pop()!();
  });

  it("TRA-4498 refuses Done while a child thread of the card's thread holds an open card that is not a sub-item", async () => {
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
          experimental_listDescendants: async ({ threadIds }: { threadIds: readonly string[] }) => ({
            threads: threadIds.map((threadId) => ({
              threadId,
              descendantIds: threadId === "thr_parent" ? ["thr_child"] : [],
            })),
          }),
        },
      },
    });
    await plugin(bb);
    disposers.push(() => harness.lifecycle.dispose());
    const board = async () => (await harness.behavior.callRpc("getBoard", {})) as BoardSnapshot;
    const columns = (await board()).columns;
    const column = (name: string) => columns.find((candidate) => candidate.name === name)!;
    const create = async (title: string, threadId: string) =>
      (await harness.behavior.callRpc("createCard", {
        projectId: "p",
        title,
        columnId: column("In Progress").id,
        threadId,
      })) as BoardCard;
    const parent = await create("Mega-PR", "thr_parent");
    const followup = await create("Follow-up", "thr_child");
    const move = (cardId: string) => harness.behavior.callRpc("moveCard", { cardId, columnId: column("Done").id });

    await expect(move(parent.id)).rejects.toThrow(
      `Cannot move ${parent.id} to Done: 1 child card is not Done or Canceled. Finish or cancel them first:\n- ${followup.id} "Follow-up" [In Progress] @thread:thr_child`,
    );
    await move(followup.id);
    await move(parent.id);
    expect((await board()).cards.find((card) => card.id === parent.id)!.columnId).toBe(column("Done").id);
  });
});
