/** Stable key so wizard steps know when to refetch availability suggestions (B3). */
export function suggestionDateKey(
  dateStart: Date | string | undefined,
  dateEnd: Date | string | null | undefined,
): string {
  if (!dateStart) return "";
  const startMs = dateStart instanceof Date ? dateStart.getTime() : new Date(dateStart).getTime();
  if (Number.isNaN(startMs)) return "";
  if (!dateEnd) return String(startMs);
  const endMs = dateEnd instanceof Date ? dateEnd.getTime() : new Date(dateEnd).getTime();
  if (Number.isNaN(endMs)) return String(startMs);
  return `${startMs}|${endMs}`;
}