import { useEffect } from "react";
import type { useSidebarThreads } from "./bb-sdk";
import { reconcileProjectScope } from "./inbox";
import { BROWSER_EVENTS } from "./lib/browser-events";
import { projectScopeCodec } from "./lib/inbox-preference-codecs";
import { STORAGE_KEYS } from "./lib/storage-keys";
import { toast } from "./lib/toast";
import { usePersistedPreference } from "./lib/use-persisted-preference";

export function useProjectScope({
  projects,
  status,
}: Pick<ReturnType<typeof useSidebarThreads>, "projects" | "status">) {
  const [scope, setScope] = usePersistedPreference(STORAGE_KEYS.projectScope.key, projectScopeCodec);
  useEffect(() => {
    // Loading and failed responses cannot tell us whether a saved project was removed.
    if (status === "ready") setScope((current) => reconcileProjectScope(current, projects));
  }, [projects, status, setScope]);
  // Another plugin (Thread Finder) switches the scope to one project, or back to all.
  useEffect(() => {
    const onRequest = (event: Event) => {
      event.preventDefault();
      const { projectId } = (event as CustomEvent<{ projectId: string | null }>).detail;
      if (projectId === null) setScope([]);
      else if (status === "ready" && !projects.some((project) => project.id === projectId)) {
        toast.error("This project no longer exists");
      } else setScope([projectId]);
    };
    window.addEventListener(BROWSER_EVENTS.projectScopeCommand, onRequest);
    return () => window.removeEventListener(BROWSER_EVENTS.projectScopeCommand, onRequest);
  }, [projects, status, setScope]);
  return [scope, setScope] as const;
}
