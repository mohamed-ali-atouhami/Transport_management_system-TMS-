import { z } from "zod";
import { isCloudinaryImageUrlForAccount } from "@/lib/cloudinary/upload-policy";

function optionalCloudinaryImageUrl() {
  return z
    .union([z.literal(""), z.null(), z.string()])
    .optional()
    .nullable()
    .superRefine((val, ctx) => {
      if (val === null || val === undefined || val === "") return;
      const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
      if (!cloudName) return;
      if (!isCloudinaryImageUrlForAccount(String(val), cloudName)) {
        ctx.addIssue({
          code: "custom",
          message: "Image URL must be from this application's Cloudinary account",
        });
      }
    });
}

// Trip Schemas
export const tripSchema = z.object({
  id: z.string().optional(),
  driverId: z.string().min(1, { message: "Driver is required!" }),
  vehicleId: z.string().min(1, { message: "Vehicle is required!" }),
  departure: z.string().min(1, { message: "Departure location is required!" }),
  destination: z.string().min(1, { message: "Destination location is required!" }),
  dateStart: z.coerce.date({ message: "Start date is required!" }),
  dateEnd: z.coerce.date().optional().nullable(),
  estimatedDuration: z.coerce.number().positive().optional().nullable(),
  actualDuration: z.coerce.number().positive().optional().nullable(),
  distance: z.coerce.number().positive().optional().nullable(),
  status: z.enum(["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"]).optional(),
  totalCost: z.coerce.number().min(0).optional(),
  notes: z.string().optional().nullable(),
});

export type TripSchema = z.infer<typeof tripSchema>;

// Vehicle Schemas
export const vehicleSchema = z.object({
  id: z.string().optional(),
  plateNumber: z.string().min(1, { message: "Plate number is required!" }),
  type: z.string().min(1, { message: "Type is required!" }),
  brand: z.string().min(1, { message: "Brand is required!" }),
  model: z.string().min(1, { message: "Model is required!" }),
  status: z.enum(["ACTIVE", "IN_MAINTENANCE", "INACTIVE"]).optional(),
  image: optionalCloudinaryImageUrl(),
  mileage: z.coerce.number().min(0).optional(),
  purchaseDate: z.coerce.date().optional().nullable(),
  lastServiceDate: z.coerce.date().optional().nullable(),
  capacityWeight: z.coerce.number().positive().optional().nullable(),
  capacityVolume: z.coerce.number().positive().optional().nullable(),
});

export type VehicleSchema = z.infer<typeof vehicleSchema>;

// User Schemas (for edit only)
export const userSchema = z.object({
  id: z.string(),
  name: z.string().min(1, { message: "Name is required!" }),
  email: z.union([z.string().email(), z.literal("")]).optional().nullable(),
  username: z.string().optional().nullable(), // Optional - can be cleared
  phone: z.string().optional().nullable(),
  role: z.enum(["ADMIN", "DRIVER", "CLIENT"]),
  image: optionalCloudinaryImageUrl(),
  licenseNumber: z.string().optional(),
  experienceYears: z.coerce.number().min(0).optional(),
  companyName: z.string().optional(),
  address: z.string().optional(),
  vatNumber: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.role === "DRIVER" && !data.licenseNumber?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "A license number is required for a driver.",
      path: ["licenseNumber"],
    });
  }
  if (data.role === "CLIENT" && !data.companyName?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Company name is required for a client",
      path: ["companyName"],
    });
  }
  if (data.role === "CLIENT" && !data.address?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Address is required for a client",
      path: ["address"],
    });
  }
});

export type UserSchema = z.infer<typeof userSchema>;

// Shipment Schemas
export const shipmentSchema = z.object({
  id: z.string().optional(),
  tripId: z.string().optional().nullable(),
  clientId: z.string().min(1, { message: "Client is required!" }),
  trackingNumber: z.string().min(1, { message: "Tracking number is required!" }),
  description: z.string().min(1, { message: "Description is required!" }),
  weight: z.coerce.number().positive().optional().nullable(),
  volume: z.coerce.number().positive().optional().nullable(),
  price: z.coerce.number().min(0, { message: "Price is required!" }),
  pickupAddress: z.string().min(1, { message: "Pickup address is required!" }),
  deliveryAddress: z.string().min(1, { message: "Delivery address is required!" }),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  status: z.enum(["PENDING", "ASSIGNED", "IN_TRANSIT", "DELIVERED", "CANCELLED"]).optional(),
  pickupDate: z.coerce.date().optional().nullable(),
  deliveryDate: z.coerce.date().optional().nullable(),
});

export type ShipmentSchema = z.infer<typeof shipmentSchema>;

// Client Shipment Request Schema (simplified - for clients to request shipments)
export const clientShipmentRequestSchema = z.object({
  description: z.string().min(1, { message: "Description is required!" }),
  weight: z.coerce.number().positive().optional().nullable(),
  volume: z.coerce.number().positive().optional().nullable(),
  pickupAddress: z.string().min(1, { message: "Pickup address is required!" }),
  deliveryAddress: z.string().min(1, { message: "Delivery address is required!" }),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  pickupDate: z.coerce.date().optional().nullable(),
});

export type ClientShipmentRequestSchema = z.infer<typeof clientShipmentRequestSchema>;

// Expense Schemas
export const expenseSchema = z.object({
  id: z.string().optional(),
  tripId: z.string().optional().nullable(),
  vehicleId: z.string().optional().nullable(),
  type: z.enum(["FUEL", "TOLL", "REPAIR", "MAINTENANCE", "OTHER"], {
    message: "Expense type is required!",
  }),
  amount: z.coerce.number().positive({ message: "Amount must be greater than 0!" }),
  date: z.coerce.date({ message: "Date is required!" }),
  note: z.string().optional().nullable(),
  receiptUrl: optionalCloudinaryImageUrl(),
});

export type ExpenseSchema = z.infer<typeof expenseSchema>;

// Maintenance Schemas
export const maintenanceSchema = z.object({
  id: z.string().optional(),
  vehicleId: z.string().min(1, { message: "Vehicle is required!" }),
  date: z.coerce.date({ message: "Date is required!" }),
  cost: z.coerce.number().nonnegative({ message: "Cost must be 0 or greater!" }),
  description: z.string().optional().nullable(),
  type: z.enum(["SERVICE", "REPAIR", "INSPECTION"], {
    message: "Maintenance type is required!",
  }),
});

export type MaintenanceSchema = z.infer<typeof maintenanceSchema>;

// Driver Profile Schemas
export const driverProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  licenseNumber: z.string().min(1, { message: "License number is required!" }),
  experienceYears: z.coerce.number().min(0, { message: "Experience years must be 0 or greater!" }),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"], { message: "Status is required!" }),
});

export type DriverProfileSchema = z.infer<typeof driverProfileSchema>;

// Client Profile Schemas
export const clientProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  companyName: z.string().min(1, { message: "Company name is required!" }),
  address: z.string().min(1, { message: "Address is required!" }),
  vatNumber: z.string().optional().nullable(),
});

export type ClientProfileSchema = z.infer<typeof clientProfileSchema>;

/** Whitelisted fields for client self-service (M5 d): address + contact only. */
export const clientSelfServiceProfileSchema = z
  .object({
    address: z.string().trim().min(1, { message: "Address is required!" }),
    phone: z.string().optional().nullable(),
    email: z.union([z.string().email({ message: "Enter a valid email address" }), z.literal("")]).optional(),
  })
  .superRefine((val, ctx) => {
    const email = val.email?.trim();
    if (email && email.toLowerCase().includes("placeholder.local")) {
      ctx.addIssue({
        code: "custom",
        message: "Use a real email address, not a placeholder domain.",
        path: ["email"],
      });
    }
  });

export type ClientSelfServiceProfileInput = z.infer<
  typeof clientSelfServiceProfileSchema
>;

// --- M1 PR7: shared server-action inputs ---

export const entityIdSchema = z.string().trim().min(1, { message: "ID is required" }).max(64);

export const updateTripInputSchema = tripSchema.extend({
  id: entityIdSchema,
});

export const updateShipmentInputSchema = shipmentSchema.extend({
  id: entityIdSchema,
});

export const updateVehicleInputSchema = vehicleSchema.extend({
  id: entityIdSchema,
});

export const updateExpenseInputSchema = expenseSchema.extend({
  id: entityIdSchema,
});

export const updateMaintenanceInputSchema = maintenanceSchema.extend({
  id: entityIdSchema,
});

export const tripStatusSchema = z.enum(["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"]);
export const shipmentStatusSchema = z.enum([
  "PENDING",
  "ASSIGNED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
]);
export const issueStatusSchema = z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]);
export const issueTypeSchema = z.enum([
  "VEHICLE_BREAKDOWN",
  "ACCIDENT",
  "DELAY",
  "SHIPMENT_PROBLEM",
  "OTHER",
]);
export const priorityLevelSchema = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const notificationFiltersSchema = paginationSchema.extend({
  status: z.enum(["UNREAD", "READ"]).optional(),
  type: z.enum(["SYSTEM", "TRIP_UPDATE", "PAYMENT", "SHIPMENT", "GENERAL"]).optional(),
});

export const tripStatusUpdateInputSchema = z.object({
  tripId: entityIdSchema,
  status: tripStatusSchema,
});

export const shipmentStatusUpdateInputSchema = z.object({
  shipmentId: entityIdSchema,
  status: shipmentStatusSchema,
});

export const assignShipmentToTripInputSchema = z.object({
  shipmentId: entityIdSchema,
  tripId: entityIdSchema,
});

export const reportTripIssueInputSchema = z.object({
  tripId: entityIdSchema,
  issueType: issueTypeSchema,
  description: z.string().trim().min(1, { message: "Description is required" }).max(5000),
  severity: priorityLevelSchema,
});

export const issueStatusUpdateInputSchema = z.object({
  issueId: entityIdSchema,
  status: issueStatusSchema,
  resolution: z.string().trim().max(5000).optional(),
});

export const issueListFiltersSchema = z.object({
  status: issueStatusSchema.optional(),
  severity: priorityLevelSchema.optional(),
  type: issueTypeSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

export const vehicleStatusUpdateInputSchema = z.object({
  vehicleId: entityIdSchema,
  status: z.enum(["ACTIVE", "IN_MAINTENANCE", "INACTIVE"]),
});

export const driverStatusUpdateInputSchema = z.object({
  driverId: entityIdSchema,
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
});

export const smartSuggestionsDateInputSchema = z.object({
  dateStart: z.coerce.date(),
  dateEnd: z.coerce.date().optional().nullable(),
});

export const expensesListQuerySchema = z.object({
  search: z.string().max(200).optional().default(""),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sort: z.enum(["date", "amount", "type"]).default("date"),
  order: z.enum(["asc", "desc"]).default("desc"),
  tripId: entityIdSchema.optional(),
  vehicleId: entityIdSchema.optional(),
  type: z.enum(["FUEL", "TOLL", "REPAIR", "MAINTENANCE", "OTHER"]).optional(),
});

const roleFieldsRefine = (
  data: {
    role: "ADMIN" | "DRIVER" | "CLIENT";
    licenseNumber?: string;
    companyName?: string;
    address?: string;
  },
  ctx: z.RefinementCtx,
) => {
  if (data.role === "DRIVER" && !data.licenseNumber?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "A license number is required for a driver.",
      path: ["licenseNumber"],
    });
  }
  if (data.role === "CLIENT") {
    if (!data.companyName?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Company name is required for a client",
        path: ["companyName"],
      });
    }
    if (!data.address?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Address is required for a client",
        path: ["address"],
      });
    }
  }
};

export const inviteUserInputSchema = z
  .object({
    name: z.string().trim().min(1, { message: "Name is required" }),
    email: z.union([z.string().email(), z.literal("")]).optional(),
    username: z.string().trim().min(1, { message: "Username is required" }),
    role: z.enum(["ADMIN", "DRIVER", "CLIENT"]),
    phone: z.string().optional(),
    licenseNumber: z.string().optional(),
    experienceYears: z.number().min(0).optional(),
    companyName: z.string().optional(),
    address: z.string().optional(),
    vatNumber: z.string().optional(),
  })
  .superRefine(roleFieldsRefine);

export const assignUserRoleInputSchema = z
  .object({
    identifier: z.string().trim().min(1, { message: "Email or username is required" }),
    role: z.enum(["ADMIN", "DRIVER", "CLIENT"]),
    licenseNumber: z.string().optional(),
    experienceYears: z.number().min(0).optional(),
    companyName: z.string().optional(),
    address: z.string().optional(),
    vatNumber: z.string().optional(),
  })
  .superRefine(roleFieldsRefine);

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Current password is required" }),
    newPassword: z.string().min(8, { message: "New password must be at least 8 characters" }),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  });

/** Client-only confirmation field (M4 e); API uses `changePasswordInputSchema`. */
export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Current password is required" }),
    newPassword: z.string().min(8, { message: "New password must be at least 8 characters" }),
    confirmPassword: z.string().min(1, { message: "Confirm your new password" }),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirmation do not match",
    path: ["confirmPassword"],
  });

export type InviteUserFormValues = z.infer<typeof inviteUserInputSchema>;
export type AssignUserRoleFormValues = z.infer<typeof assignUserRoleInputSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;