"use client";

import { formatDistanceToNow } from "date-fns";
import { useEffect, useState } from "react";

/**
 * The trip page used to format dates on the server, while notifications format
 * them in the browser. Those clocks can disagree by the server's timezone.
 * Format here, after mount, so every viewer sees their own clock.
 */
export default function LocalDateTime({
  value,
  withTime = true,
  relative = false,
}: {
  value: Date | string | number;
  withTime?: boolean;
  relative?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      setText(null);
      return;
    }
    if (relative) {
      setText(formatDistanceToNow(date, { addSuffix: true }));
      return;
    }
    setText(
      date.toLocaleString("en-US", {
        month: withTime ? "long" : "short",
        day: "numeric",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    );
  }, [value, withTime, relative]);

  const iso =
    typeof value === "string" || typeof value === "number" || value instanceof Date
      ? new Date(value).toISOString()
      : undefined;
  const validIso = iso && !Number.isNaN(new Date(iso).getTime()) ? iso : undefined;

  return <time dateTime={validIso}>{text}</time>;
}
