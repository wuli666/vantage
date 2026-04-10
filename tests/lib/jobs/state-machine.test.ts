import { describe, expect, it } from "vitest";
import { assertTransition } from "@/lib/jobs/state-machine";

describe("job state machine", () => {
  it("allows scored to move to rewrite_ready", () => {
    expect(assertTransition("scored", "rewrite_ready")).toBe(true);
  });

  it("rejects discovered to awaiting_apply_confirmation", () => {
    expect(() =>
      assertTransition("discovered", "awaiting_apply_confirmation"),
    ).toThrow("Invalid transition");
  });
});
