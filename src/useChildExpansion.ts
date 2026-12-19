import { useCallback, useEffect, useMemo } from "react";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import type { ChildExpansionChoice } from "./child-expansion";
import { childExpansionCodec } from "./lib/inbox-preference-codecs";
import { STORAGE_KEYS } from "./lib/storage-keys";
import { usePersistedPreference } from "./lib/use-persisted-preference";

function withMember(current: Set<string>, id: string, member: boolean): Set<string> {
  if (current.has(id) === member) return current;
  const next = new Set(current);
  if (member) next.add(id);
  else next.delete(id);
  return next;
}

/**
 * Each parent's child-row choice, saved on this device. A parent missing from
 * both sets is "auto"; ids whose children are all gone are dropped.
 */
export function useChildExpansion(childrenByParentId: ReadonlyMap<string, readonly PluginSidebarThread[]>) {
  const [expandedIds, setExpandedIds] = usePersistedPreference(STORAGE_KEYS.childExpansion.key, childExpansionCodec);
  const [collapsedIds, setCollapsedIds] = usePersistedPreference(STORAGE_KEYS.childCollapse.key, childExpansionCodec);
  useEffect(() => {
    const prune = (current: Set<string>) => {
      const next = new Set([...current].filter((threadId) => childrenByParentId.has(threadId)));
      return next.size === current.size ? current : next;
    };
    setExpandedIds(prune);
    setCollapsedIds(prune);
  }, [childrenByParentId, setExpandedIds, setCollapsedIds]);
  const childExpansion = useMemo(() => {
    const choices = new Map<string, ChildExpansionChoice>();
    for (const id of collapsedIds) choices.set(id, "collapsed");
    for (const id of expandedIds) choices.set(id, "expanded");
    return choices;
  }, [expandedIds, collapsedIds]);
  const setChildrenOpen = useCallback(
    (parentThreadId: string, open: boolean) => {
      setExpandedIds((current) => withMember(current, parentThreadId, open));
      setCollapsedIds((current) => withMember(current, parentThreadId, !open));
    },
    [setExpandedIds, setCollapsedIds],
  );
  return { childExpansion, setChildrenOpen, setExpandedIds };
}
