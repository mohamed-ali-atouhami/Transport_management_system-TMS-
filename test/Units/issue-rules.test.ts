import { describe, expect, it } from "vitest";
import { allowedIssueTransitions, canTransitionIssueStatus } from "@/lib/domain/issue-rules";

describe("issue-rules", () => {
  it("allows the same transitions as IssueActions", () => {
    expect(allowedIssueTransitions("OPEN")).toEqual(["IN_PROGRESS", "RESOLVED", "CLOSED"]);
    expect(canTransitionIssueStatus("RESOLVED", "CLOSED")).toBe(true);
    expect(canTransitionIssueStatus("OPEN", "CLOSED")).toBe(true);
    expect(canTransitionIssueStatus("CLOSED", "IN_PROGRESS")).toBe(false);
  });
});