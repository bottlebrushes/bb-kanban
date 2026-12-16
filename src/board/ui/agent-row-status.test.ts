import { describe, expect, it } from "vitest";
import { agentRowStatuses } from "./agent-row-status";

describe("agentRowStatuses", () => {
  it("marks a working thread as running, and says when the agent needs a person or failed", () => {
    expect(
      agentRowStatuses([
        { threadId: "thr_one", agent: "auto-dev", status: "working" },
        { threadId: "thr_two", agent: "auto-dev", status: "waiting" },
        { threadId: "thr_three", agent: "auto-dev", status: "failed" },
      ]),
    ).toEqual(
      new Map([
        ["thr_one", { icon: "Bot", label: "auto-dev is working", tone: "running" }],
        ["thr_two", { icon: "Bot", label: "auto-dev needs you", tone: "default" }],
        ["thr_three", { icon: "Bot", label: "auto-dev failed", tone: "error" }],
      ]),
    );
  });
});
