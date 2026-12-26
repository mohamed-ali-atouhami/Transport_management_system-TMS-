import type { IssueStatus } from "@prisma/client";

/** Allowed admin transitions (matches IssueActions UI). */
const TRANSITIONS: Record<IssueStatus, readonly IssueStatus[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED"],
  CLOSED: ["OPEN"],
};

export function allowedIssueTransitions(from: IssueStatus): IssueStatus[] {
  return [...TRANSITIONS[from]];
}

export function canTransitionIssueStatus(from: IssueStatus, to: IssueStatus): boolean {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
}

export function issueStatusTransitionError(from: IssueStatus, to: IssueStatus): string | null {
  if (canTransitionIssueStatus(from, to)) return null;
  return `Cannot change issue status from ${from} to ${to}.`;
}