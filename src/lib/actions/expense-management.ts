"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { requireRole } from "@/lib/auth/rbac";
import {
  entityIdSchema,
  expenseSchema,
  expensesListQuerySchema,
  updateExpenseInputSchema,
  type ExpenseSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import { auth } from "@clerk/nextjs/server";
import { oneOf, sortDirection } from "@/lib/list-query";
import { revalidateTransportData } from "@/lib/domain/trip-rules";
import type { FormActionState } from "@/types/action-result";
import type { Prisma } from "@prisma/client";

// ==================== Create Expense ====================

export async function createExpense(currentState: FormActionState, formData: ExpenseSchema) {
  const parsed = parseActionInput(expenseSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const { userId } = await auth();
    if (!userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    // Validate trip if provided
    if (formData.tripId) {
      const trip = await prisma.trip.findUnique({
        where: { id: formData.tripId },
      });

      if (!trip) {
        return {
          success: false,
          error: "Trip not found",
        };
      }
    }

    // Validate vehicle if provided
    if (formData.vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: formData.vehicleId },
      });

      if (!vehicle) {
        return {
          success: false,
          error: "Vehicle not found",
        };
      }
    }

    await prisma.expense.create({
      data: {
        tripId: formData.tripId || null,
        vehicleId: formData.vehicleId || null,
        createdById: userId,
        type: formData.type,
        amount: formData.amount,
        date: formData.date,
        note: formData.note || null,
        receiptUrl: formData.receiptUrl || null,
      },
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create expense", "createexpense"),
    };
  }
}

// ==================== Update Expense ====================

export async function updateExpense(currentState: FormActionState, formData: ExpenseSchema) {
  const parsed = parseActionInput(updateExpenseInputSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const { id, ...updateData } = formData;

    // Validate trip if provided
    if (updateData.tripId) {
      const trip = await prisma.trip.findUnique({
        where: { id: updateData.tripId },
      });

      if (!trip) {
        return {
          success: false,
          error: "Trip not found",
        };
      }
    }

    // Validate vehicle if provided
    if (updateData.vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: updateData.vehicleId },
      });

      if (!vehicle) {
        return {
          success: false,
          error: "Vehicle not found",
        };
      }
    }

    await prisma.expense.update({
      where: { id },
      data: {
        tripId: updateData.tripId || null,
        vehicleId: updateData.vehicleId || null,
        type: updateData.type,
        amount: updateData.amount,
        date: updateData.date,
        note: updateData.note || null,
        receiptUrl: updateData.receiptUrl || null,
      },
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update expense", "updateexpense"),
    };
  }
}

// ==================== Delete Expense ====================

export async function deleteExpense(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    await prisma.expense.delete({
      where: { id },
    });

    revalidateTransportData();

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: clientErrorMessage(error, "Failed to delete expense", "deleteexpense") };
  }
}

// ==================== Get Expenses ====================

type ExpensesListQuery = {
  search?: string;
  page?: number;
  limit?: number;
  sort?: string;
  order?: "asc" | "desc";
  tripId?: string;
  vehicleId?: string;
  type?: string;
};

export async function getExpenses(query: ExpensesListQuery = {}) {
  const parsed = parseActionInput(expensesListQuerySchema, query ?? {});
  if (!parsed.ok) {
    return {
      expenses: [],
      count: 0,
      totalPages: 0,
      error: parsed.error,
    };
  }
  const { search, page, limit, sort, order, tripId, vehicleId, type } = parsed.data;

  try {
    await requireRole("admin");

    const skip = (page - 1) * limit;

    const where: Prisma.ExpenseWhereInput = {};

    if (search) {
      where.OR = [
        { note: { contains: search, mode: "insensitive" } },
      ];
    }

    if (tripId) {
      where.tripId = tripId;
    }

    if (vehicleId) {
      where.vehicleId = vehicleId;
    }

    const expenseType = oneOf(type, ["FUEL", "TOLL", "REPAIR", "MAINTENANCE", "OTHER"] as const);
    if (expenseType) {
      where.type = expenseType;
    }

    const direction = sortDirection(order);
    const orderBy: Prisma.ExpenseOrderByWithRelationInput = {};
    if (sort === "amount") {
      orderBy.amount = direction;
    } else if (sort === "date") {
      orderBy.date = direction;
    } else if (sort === "type") {
      orderBy.type = direction;
    } else {
      orderBy.createdAt = direction;
    }

    const [expenses, count] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          trip: {
            select: {
              id: true,
              departure: true,
              destination: true,
            },
          },
          vehicle: {
            select: {
              id: true,
              plateNumber: true,
              brand: true,
              model: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.expense.count({ where }),
    ]);

    return {
      expenses,
      count,
      totalPages: Math.ceil(count / limit),
      error: null as string | null,
    };
  } catch (error: unknown) {
    return {
      expenses: [],
      count: 0,
      totalPages: 0,
      error: clientErrorMessage(error, "Failed to load expenses", "getExpenses"),
    };
  }
}

// ==================== Get Expense ====================

export async function getExpense(id: string) {
  const idParsed = parseActionInput(entityIdSchema, id);
  if (!idParsed.ok) {
    return null;
  }
  id = idParsed.data;

  try {
    await requireRole("admin");

    const expense = await prisma.expense.findUnique({
      where: { id },
      include: {
        trip: {
          select: {
            id: true,
            departure: true,
            destination: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            plateNumber: true,
            brand: true,
            model: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return expense;
  } catch (error: unknown) {
    console.error("Error fetching expense:", error);
    return null;
  }
}

// ==================== Get Trips for Select ====================

export async function getTripsForExpense() {
  try {
    await requireRole("admin");

    const trips = await prisma.trip.findMany({
      select: {
        id: true,
        departure: true,
        destination: true,
        dateStart: true,
      },
      orderBy: {
        dateStart: "desc",
      },
    });

    return trips;
  } catch (error: unknown) {
    console.error("Error fetching trips:", error);
    return [];
  }
}

// ==================== Get Vehicles for Select ====================

export async function getVehiclesForExpense() {
  try {
    await requireRole("admin");

    const vehicles = await prisma.vehicle.findMany({
      select: {
        id: true,
        plateNumber: true,
        brand: true,
        model: true,
        type: true,
      },
      orderBy: {
        plateNumber: "asc",
      },
    });

    return vehicles;
  } catch (error: unknown) {
    console.error("Error fetching vehicles:", error);
    return [];
  }
}

