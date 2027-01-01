"use client";

import { IssueActions } from "@/components/admin/tables/IssueActions";
import type { IssueListItem } from "@/types/entities";

type Props = {
  issue: Pick<IssueListItem, "id" | "status" | "resolution">;
};

/** Admin status controls on the issue detail page (reuses list row actions). */
export function IssueDetailActions({ issue }: Props) {
  return (
    <div className="flex items-center">
      <IssueActions issue={issue} />
    </div>
  );
}