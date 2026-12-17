import { useEffect, useState } from "react";
import { useRpc } from "@get-bb/plugin-sdk/app";
import type { boardRpcContract } from "../contract";

/** Wait this long after the last keystroke before asking Thread Finder, whose answer takes Claude Haiku a second or two. */
const SEARCH_DEBOUNCE_MS = 500;
const NO_THREADS: ReadonlySet<string> = new Set();

/**
 * The threads Thread Finder ranks for a board search (server/thread-search.ts),
 * so a card matches what its thread was about; empty while the box is blank.
 */
export function useThreadSearch(search: string): ReadonlySet<string> {
  const rpc = useRpc<typeof boardRpcContract>();
  const [found, setFound] = useState<{ query: string; threadIds: ReadonlySet<string> } | null>(null);
  const query = search.trim();

  useEffect(() => {
    if (query.length === 0) return;
    let live = true;
    const timer = window.setTimeout(() => {
      rpc.call("searchThreads", { query }).then(
        (result) => live && setFound({ query, threadIds: new Set(result.threadIds) }),
        // The words on the cards still match; meaning search is best effort.
        () => live && setFound({ query, threadIds: NO_THREADS }),
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [rpc, query]);

  return found !== null && found.query === query ? found.threadIds : NO_THREADS;
}
