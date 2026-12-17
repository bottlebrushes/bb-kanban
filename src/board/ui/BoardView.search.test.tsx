// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BoardCard, BoardSnapshot } from "../contract";
import { BoardView } from "./BoardView";

const card = (id: string, title: string, threadId: string | null): BoardCard => ({
  id,
  projectId: "p1",
  columnId: "c1",
  title,
  description: "",
  position: 0,
  threadId,
  parentCardId: null,
  priority: 0,
  linear: null,
  linearProject: null,
  assignee: null,
  createdAt: 0,
  updatedAt: 0,
});

const snapshot: BoardSnapshot = {
  projects: [],
  columns: [
    { id: "c1", projectId: "p1", name: "Todo", category: "unstarted", position: 0, linearStateId: null, color: null },
  ],
  cards: [
    card("found", "Devbox gcloud access without daily re-login", "t1"),
    card("other", "Sender warmup limits", "t2"),
    card("words", "Rotate gcloud credentials", null),
  ],
  relations: [],
  duplicates: [],
  waits: [],
  externalAgents: [],
  linearConfigured: false,
  linearViewerId: null,
};

const call = vi.fn(async (method: string, input: { query?: string }) =>
  method === "searchThreads" && input.query === "give dev boxes credentials gcloud" ? { threadIds: ["t1", "t9"] } : {},
);
vi.mock("@get-bb/plugin-sdk/app", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRpc: () => ({ call }),
  useBbNavigate: () => vi.fn(),
  useSdk: () => ({}),
  useSidebarThreadRowStatuses: () => new Map(),
}));
vi.mock("./useBoard", () => ({
  useBoard: () => ({ snapshot, error: null, refresh: vi.fn(), patch: vi.fn() }),
}));

describe("BoardView search", () => {
  it("keeps cards whose thread Thread Finder found, beside cards matching every word", async () => {
    render(
      <BoardView
        projectId={null}
        threads={[]}
        threadProjectIds={[]}
        pinnedProjectIds={[]}
        projects={[{ id: "p1", name: "One", isPersonal: false }]}
        isSettled={() => false}
        activeThreadId={null}
        providerById={new Map()}
        projectIconRevision={0}
        onNavigate={() => {}}
        childrenByParent={new Map()}
        childExpansion={new Map()}
        showRunningChildrenWhenCollapsed={false}
        onSetChildrenOpen={() => {}}
        now={0}
        onSettleThread={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "gcloud credentials" } });
    expect(screen.getByText("Rotate gcloud credentials")).toBeTruthy();
    expect(screen.queryByText("Devbox gcloud access without daily re-login")).toBeNull();

    fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "give dev boxes credentials gcloud" } });
    expect(await screen.findByText("Devbox gcloud access without daily re-login")).toBeTruthy();
    expect(screen.queryByText("Sender warmup limits")).toBeNull();
    expect(screen.queryByText("Rotate gcloud credentials")).toBeNull();
  });
});
