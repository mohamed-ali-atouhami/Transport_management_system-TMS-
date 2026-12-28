import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Liveness + DB ping for Docker/orchestration. No auth; no internal details beyond db status.
 */
export async function GET() {
  let database: "ok" | "error" = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.error("[health] database ping failed", error);
    database = "error";
  }

  const status = database === "ok" ? 200 : 503;
  return Response.json(
    {
      status: database === "ok" ? "ok" : "degraded",
      database,
    },
    { status },
  );
}