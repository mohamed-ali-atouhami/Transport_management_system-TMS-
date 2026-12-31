"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { requireRole } from "@/lib/auth/rbac";
import {
  maintenanceSchema,
  updateMaintenanceInputSchema,
  type MaintenanceSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import { syncVehicleLastServiceDate } from "@/lib/domain/vehicle-maintenance";
import { revalidateTransportData } from "@/lib/domain/trip-rules";
import type { FormActionState } from "@/types/action-result";
import { revalidatePath } from "next/cache";

function revalidateMaintenanceViews() {
  revalidateTransportData();
  revalidatePath("/list/maintenance");
  revalidatePath("/list/vehicles");
  revalidatePath("/list/vehicles/[id]", "page");
}

export async function createMaintenance(currentState: FormActionState, formData: MaintenanceSchema) {
  const parsed = parseActionInput(maintenanceSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: formData.vehicleId },
      select: { id: true },
    });
    if (!vehicle) {
      return { success: false, error: "Vehicle not found" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.maintenance.create({
        data: {
          vehicleId: formData.vehicleId,
          date: formData.date,
          cost: formData.cost,
          description: formData.description || null,
          type: formData.type,
        },
      });
      await syncVehicleLastServiceDate(formData.vehicleId, tx);
    });

    revalidateMaintenanceViews();
    return { success: true, error: false };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create maintenance record", "createmaintenance"),
    };
  }
}

export async function updateMaintenance(currentState: FormActionState, formData: MaintenanceSchema) {
  const parsed = parseActionInput(updateMaintenanceInputSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const existing = await prisma.maintenance.findUnique({
      where: { id: formData.id },
      select: { id: true, vehicleId: true },
    });
    if (!existing) {
      return { success: false, error: "Maintenance record not found" };
    }

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: formData.vehicleId },
      select: { id: true },
    });
    if (!vehicle) {
      return { success: false, error: "Vehicle not found" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.maintenance.update({
        where: { id: formData.id },
        data: {
          vehicleId: formData.vehicleId,
          date: formData.date,
          cost: formData.cost,
          description: formData.description || null,
          type: formData.type,
        },
      });

      const vehicleIds = new Set([existing.vehicleId, formData.vehicleId]);
      for (const vehicleId of vehicleIds) {
        await syncVehicleLastServiceDate(vehicleId, tx);
      }
    });

    revalidateMaintenanceViews();
    return { success: true, error: false };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update maintenance record", "updatemaintenance"),
    };
  }
}

export async function deleteMaintenance(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const existing = await prisma.maintenance.findUnique({
      where: { id },
      select: { vehicleId: true },
    });
    if (!existing) {
      return { success: false, error: "Maintenance record not found" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.maintenance.delete({ where: { id } });
      await syncVehicleLastServiceDate(existing.vehicleId, tx);
    });

    revalidateMaintenanceViews();
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to delete maintenance record", "deletemaintenance"),
    };
  }
}
