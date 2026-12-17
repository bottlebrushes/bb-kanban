// Board search by meaning: the board asks Thread Finder (the thread-finder
// plugin) which threads a search describes, so a card turns up for what its
// thread was about, not only for the words on the card. Thread Finder has
// Claude Haiku pick those threads from its best candidates; when Haiku can't
// be asked, its fast ranking's top threads stand in.
import type { BbPluginApi, ExperimentalPluginRpcHandlerContext } from "@get-bb/plugin-sdk";
import { z } from "zod";

const THREAD_FINDER_PLUGIN_ID = "thread-finder";
/** Without Haiku, the cards of Thread Finder's fast top threads match, as many as its search box lists. */
const FAST_THREAD_LIMIT = 20;

const searchResultSchema = z.object({
  hits: z.array(z.object({ threadId: z.string() })),
  ranking: z.enum(["model", "fast"]),
  /** With model ranking, the leading hits Haiku judged to be what the search describes. */
  matched: z.number(),
});

interface ThreadSearchRpc {
  searchThreads(
    input: { query: string },
    context: ExperimentalPluginRpcHandlerContext,
  ): Promise<{ threadIds: string[] }>;
}

export function createThreadSearch(bb: BbPluginApi): ThreadSearchRpc {
  return {
    async searchThreads({ query }, context) {
      try {
        const result = await bb.sdk.plugins.callRpc({
          pluginId: THREAD_FINDER_PLUGIN_ID,
          method: "search",
          input: { query, limit: FAST_THREAD_LIMIT, rerank: true },
          outputSchema: searchResultSchema,
          signal: context.experimental_signal,
        });
        const found = result.ranking === "model" ? result.hits.slice(0, result.matched) : result.hits;
        return { threadIds: found.map((hit) => hit.threadId) };
      } catch (error) {
        // Thread Finder is a separate plugin; without it the board matches card words only.
        bb.log.warn(`board search by meaning failed: ${error instanceof Error ? error.message : String(error)}`);
        return { threadIds: [] };
      }
    },
  };
}
