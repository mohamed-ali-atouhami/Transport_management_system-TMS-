import { prisma } from "@/lib/prisma";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_SHIPMENT_REQUESTS_PER_HOUR = 20;
const MAX_ISSUE_REPORTS_PER_HOUR = 15;

/** Returns a user-facing message when throttled, otherwise null. */
export async function shipmentRequestThrottleMessage(
  clientProfileId: string,
): Promise<string | null> {
  const since = new Date(Date.now() - WINDOW_MS);
  const count = await prisma.shipment.count({
    where: { clientId: clientProfileId, createdAt: { gte: since } },
  });
  if (count >= MAX_SHIPMENT_REQUESTS_PER_HOUR) {
    return "Too many shipment requests. Please wait before submitting another.";
  }
  return null;
}

export async function issueReportThrottleMessage(driverId: string): Promise<string | null> {
  const since = new Date(Date.now() - WINDOW_MS);
  const count = await prisma.issue.count({
    where: { driverId, createdAt: { gte: since } },
  });
  if (count >= MAX_ISSUE_REPORTS_PER_HOUR) {
    return "Too many issue reports. Please wait before reporting another.";
  }
  return null;
}