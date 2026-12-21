// DOM events, not persisted storage keys.
export const BROWSER_EVENTS = {
  portLinkHostChanged: "bb-sidebar:port-link-host-changed",
  threadHoverCardOpened: "bb-sidebar:thread-hover-card-opened",
  portsClosed: "bb-sidebar:ports-closed",
  snoozeCommand: "bb-sidebar:snooze-command",
  // Thread Finder (Mod+K) dispatches it with `{ projectId }`, or null for all
  // projects; a handled request is canceled. Keep the name and shape stable.
  projectScopeCommand: "bb-sidebar:project-scope-command",
} as const;
