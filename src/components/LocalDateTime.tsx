"use client";

import { useEffect, useState } from "react";

/**
 * The trip page used to format dates on the server, while notifications format
 * them in the browser. Those clocks can disagree by the server's timezone.
 * Format here, after mount, so every viewer sees their own clock.
 */
export default function LocalDateTime({
  value,
  withTime = true,
}: {
  value: Date | string | number;
  withTime?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      setText(null);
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
  }, [value, withTime]);

  return <span>{text}</span>;
}
