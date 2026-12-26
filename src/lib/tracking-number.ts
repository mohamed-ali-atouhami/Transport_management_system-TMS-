export function generateTrackingNumber(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `TRK-${year}${month}${day}-${random}`;
}

export async function allocateUniqueTrackingNumber(
  exists: (trackingNumber: string) => Promise<boolean>,
  maxAttempts = 10,
): Promise<string | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = generateTrackingNumber();
    if (!(await exists(candidate))) {
      return candidate;
    }
  }
  return null;
}