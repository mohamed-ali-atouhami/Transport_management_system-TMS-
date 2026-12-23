import { NextRequest, NextResponse } from "next/server";
import { Webhook } from "svix";
import {
  deactivateProvisionedUser,
  provisionInputFromClerkWebhook,
  syncUserRoleFromClerk,
  upsertProvisionedUser,
} from "@/lib/services/user-provisioning";

type ClerkEvent = {
  type: string;
  data: Record<string, unknown>;
};

export async function POST(req: NextRequest) {
  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ message: "Missing Svix headers" }, { status: 400 });
  }

  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json({ message: "Webhook secret not configured" }, { status: 500 });
  }

  const payload = await req.text();

  let evt: ClerkEvent;
  try {
    const wh = new Webhook(webhookSecret);
    evt = wh.verify(payload, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as ClerkEvent;
  } catch (err) {
    console.error("Clerk webhook verification failed:", err);
    return NextResponse.json({ message: "Invalid signature" }, { status: 400 });
  }

  try {
    if (evt.type === "user.created") {
      await handleUserCreated(evt.data);
    } else if (evt.type === "user.updated") {
      await handleUserUpdated(evt.data);
    } else if (evt.type === "user.deleted") {
      await handleUserDeleted(evt.data);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`Clerk webhook handler failed (${evt.type}):`, err);
    return NextResponse.json({ message: "Handler failed" }, { status: 500 });
  }
}

type ClerkWebhookUser = Parameters<typeof provisionInputFromClerkWebhook>[0];

async function handleUserCreated(userData: Record<string, unknown>) {
  const input = provisionInputFromClerkWebhook(userData as ClerkWebhookUser);
  const { created } = await upsertProvisionedUser(input);
  console.log(
    `user.created: ${created ? "Created" : "Updated"} Postgres user ${input.id} (idempotent)`,
  );
}

async function handleUserUpdated(userData: Record<string, unknown>) {
  const userId = userData.id as string | undefined;
  if (!userId) {
    throw new Error("user.updated: Missing user ID");
  }

  const roleMetadata = (userData.public_metadata as { role?: string } | undefined)?.role;
  if (roleMetadata) {
    await syncUserRoleFromClerk(userId, userData.public_metadata);
    console.log(`user.updated: Synced role for user ${userId}`);
  }
}

async function handleUserDeleted(userData: Record<string, unknown>) {
  const userId = userData.id as string | undefined;
  if (!userId) {
    throw new Error("user.deleted: Missing user ID");
  }

  const changed = await deactivateProvisionedUser(userId);
  console.log(
    `user.deleted: ${changed ? "Deactivated" : "No Postgres row for"} user ${userId}`,
  );
}