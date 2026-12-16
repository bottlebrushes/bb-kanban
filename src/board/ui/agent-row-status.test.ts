import { describe, expect, it } from "vitest";
import { agentRowStatuses } from "./agent-row-status";

describe("agentRowStatuses", () => {
  it("marks only the threads an agent works now as running, labelled with the agent", () => {
    expect(
      agentRowStatuses([
        { threadId: "thr_one", agent: "auto-dev", status: "working" },
        { threadId: "thr_two", agent: "auto-dev", status: "waiting" },
        { threadId: "thr_three", agent: "auto-dev", status: "failed" },
      ]),
    ).toEqual(new Map([["thr_one", { icon: "Bot", label: "auto-dev is working", tone: "running" }]]));
  });
});
