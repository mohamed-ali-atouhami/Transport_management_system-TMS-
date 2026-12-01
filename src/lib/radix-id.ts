"use client";

import * as React from "react";
import { useLayoutEffect } from "@radix-ui/react-use-layout-effect";

/**
 * Replacement for @radix-ui/react-id.
 *
 * The published helper stores React.useId() in state during render. In this app
 * that id is not the same in the server HTML and the first client render, so every
 * Radix menu button fails hydration. Generate the id after mount instead. The server
 * HTML and the first client render both omit it, which matches.
 */
let count = 0;

function useId(deterministicId?: string): string {
  const [id, setId] = React.useState<string | undefined>(deterministicId);

  useLayoutEffect(() => {
    if (!deterministicId) {
      setId((current) => current ?? String(++count));
    }
  }, [deterministicId]);

  const value = deterministicId || id;
  return value ? `radix-${value}` : "";
}

export { useId };
