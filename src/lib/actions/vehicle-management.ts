"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { requireRole } from "@/lib/auth/rbac";
import {
  updateVehicleInputSchema,
  vehicleSchema,
  vehicleStatusUpdateInputSchema,
  type VehicleSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import type { FormActionState } from "@/types/action-result";
import type { Prisma } from "@prisma/client";

// ==================== Types ====================

// ==================== Create Vehicle ====================

export async function createVehicle(currentState: FormActionState, formData: VehicleSchema) {
  const parsed = parseActionInput(vehicleSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    // Check if plate number already exists
    const existing = await prisma.vehicle.findUnique({
      where: { plateNumber: formData.plateNumber },
    });

    if (existing) {
      return {
        success: false,
        error: "A vehicle with this plate number already exists",
      };
    }

    await prisma.vehicle.create({
      data: {
        plateNumber: formData.plateNumber,
        type: formData.type,
        brand: formData.brand,
        model: formData.model,
        status: formData.status || "ACTIVE",
        image: formData.image || null,
        mileage: formData.mileage || 0,
        purchaseDate: formData.purchaseDate || null,
        lastServiceDate: formData.lastServiceDate || null,
        capacityWeight: formData.capacityWeight || null,
        capacityVolume: formData.capacityVolume || null,
      },
    });

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create vehicle", "createvehicle"),
    };
  }
}

// ==================== Update Vehicle ====================

export async function updateVehicle(currentState: FormActionState, formData: VehicleSchema) {
  const parsed = parseActionInput(updateVehicleInputSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const existing = await prisma.vehicle.findUnique({
      where: { id: formData.id },
    });

    if (!existing) {
      return {
        success: false,
        error: "Vehicle not found",
      };
    }

    // If plate number is being updated, check for duplicates
    if (formData.plateNumber && formData.plateNumber !== existing.plateNumber) {
      const duplicate = await prisma.vehicle.findUnique({
        where: { plateNumber: formData.plateNumber },
      });

      if (duplicate) {
        return {
          success: false,
          error: "A vehicle with this plate number already exists",
        };
      }
    }

    // The status menu refuses this. The edit form has its own status list and used to skip the check.
    if (formData.status && formData.status !== "ACTIVE" && formData.status !== existing.status) {
      const openTrips = await prisma.trip.count({
        where: {
          vehicleId: formData.id,
          status: { in: ["PLANNED", "ONGOING"] },
        },
      });
      if (openTrips > 0) {
        return {
          success: false,
          error: "This vehicle is assigned to a planned or ongoing trip. Finish or reassign that trip before changing its status.",
        };
      }
    }

    const updateData: Prisma.VehicleUpdateInput = {};

    if (formData.plateNumber !== undefined) updateData.plateNumber = formData.plateNumber;
    if (formData.type !== undefined) updateData.type = formData.type;
    if (formData.brand !== undefined) updateData.brand = formData.brand;
    if (formData.model !== undefined) updateData.model = formData.model;
    if (formData.status !== undefined) updateData.status = formData.status;
    if (formData.image !== undefined) {
      const nextImage = formData.image || null;
      if (nextImage !== existing.image) {
        updateData.image = nextImage;
      }
    }
    if (formData.mileage !== undefined) updateData.mileage = formData.mileage;
    if (formData.purchaseDate !== undefined) {
      updateData.purchaseDate = formData.purchaseDate || null;
    }
    if (formData.lastServiceDate !== undefined) {
      updateData.lastServiceDate = formData.lastServiceDate || null;
    }
    if (formData.capacityWeight !== undefined) {
      updateData.capacityWeight = formData.capacityWeight || null;
    }
    if (formData.capacityVolume !== undefined) {
      updateData.capacityVolume = formData.capacityVolume || null;
    }

    await prisma.vehicle.update({
      where: { id: formData.id },
      data: updateData,
    });

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update vehicle", "updatevehicle"),
    };
  }
}

// ==================== Delete Vehicle ====================

export async function deleteVehicle(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    // Check if vehicle has associated trips
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        trips: {
          where: {
            status: {
              in: ["PLANNED", "ONGOING"],
            },
          },
        },
      },
    });

    if (!vehicle) {
      return { success: false, error: "Vehicle not found" };
    }

    if (vehicle.trips.length > 0) {
      return {
        success: false,
        error: "This vehicle is on a planned or ongoing trip. Finish or reassign that trip first.",
      };
    }

    await prisma.vehicle.delete({
      where: { id },
    });

    return { success: true };
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === "P2003" || code === "P2014") {
      return {
        success: false,
        error: "This vehicle is still linked to older trips. Those trips have to stay, so the vehicle cannot be deleted.",
      };
    }
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to delete vehicle", "deleteVehicle"),
    };
  }
}

// ==================== Update Vehicle Status ====================

export async function updateVehicleStatus(vehicleId: string, status: "ACTIVE" | "IN_MAINTENANCE" | "INACTIVE") {
  const parsed = parseActionInput(vehicleStatusUpdateInputSchema, { vehicleId, status });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ vehicleId, status } = parsed.data);

  try {
    await requireRole("admin");

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
    });

    if (!vehicle) {
      return {
        success: false,
        error: "Vehicle not found",
      };
    }

    if (status !== "ACTIVE") {
      const openTrips = await prisma.trip.count({
        where: {
          vehicleId,
          status: { in: ["PLANNED", "ONGOING"] },
        },
      });
      if (openTrips > 0) {
        return {
          success: false,
          error: "This vehicle is assigned to a planned or ongoing trip. Finish or reassign that trip before changing its status.",
        };
      }
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status },
    });

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update vehicle status", "updatevehiclestatus"),
    };
  }
}

