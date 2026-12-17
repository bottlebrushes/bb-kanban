// Board search by meaning: the board asks Thread Finder (the thread-finder
// plugin) which threads a search describes, so a card turns up for what its
// thread was about, not only for the words on the card.
import type { BbPluginApi, ExperimentalPluginRpcHandlerContext } from "@get-bb/plugin-sdk";
import { z } from "zod";

const THREAD_FINDER_PLUGIN_ID = "thread-finder";
/** Thread Finder's best threads for a search, as many as its own search box lists; the cards among them match. */
const THREAD_LIMIT = 20;

const searchResultSchema = z.object({ hits: z.array(z.object({ threadId: z.string() })) });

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
          input: { query, limit: THREAD_LIMIT },
          outputSchema: searchResultSchema,
          signal: context.experimental_signal,
        });
        return { threadIds: result.hits.map((hit) => hit.threadId) };
      } catch (error) {
        // Thread Finder is a separate plugin; without it the board matches card words only.
        bb.log.warn(`board search by meaning failed: ${error instanceof Error ? error.message : String(error)}`);
        return { threadIds: [] };
      }
    },
  };
}
