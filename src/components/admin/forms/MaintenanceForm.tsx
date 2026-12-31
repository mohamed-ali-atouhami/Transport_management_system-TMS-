"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { maintenanceSchema, type MaintenanceSchema } from "@/lib/FormValidationSchema";
import { parseDateInput, toDateInputValue } from "@/lib/date-input";
import { toast } from "sonner";
import { useActionState, useEffect, useTransition } from "react";
import { createMaintenance, updateMaintenance } from "@/lib/actions/maintenance-management";
import { useRouter } from "next/navigation";

type RelatedData = {
  vehicles?: {
    id: string;
    label: string;
    plateNumber: string;
    brand: string;
    model: string;
    type: string;
  }[];
};

export default function MaintenanceForm({
  type,
  data,
  setOpen,
  relatedData,
  onSuccess,
}: {
  type: "create" | "edit";
  data?: MaintenanceSchema | null;
  setOpen: (open: boolean) => void;
  relatedData?: RelatedData;
  onSuccess?: () => void;
}) {
  const form = useForm({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      id: data?.id || "",
      vehicleId: data?.vehicleId || "",
      date: data?.date || new Date(),
      cost: data?.cost ?? 0,
      description: data?.description || "",
      type: data?.type || "SERVICE",
    },
  });

  const [isPending, startTransition] = useTransition();
  const [state, formAction] = useActionState(
    type === "create" ? createMaintenance : updateMaintenance,
    { success: false, error: false },
  );
  const router = useRouter();

  useEffect(() => {
    if (state?.success === true) {
      toast.success(`Maintenance ${type === "create" ? "created" : "updated"} successfully!`);
      setOpen(false);
      if (onSuccess) {
        onSuccess();
      } else {
        router.refresh();
      }
    } else if (state?.error) {
      toast.error(state.error || `Failed to ${type === "create" ? "create" : "update"} maintenance`);
    }
  }, [state, type, router, setOpen, onSuccess]);

  async function onSubmit(values: MaintenanceSchema) {
    startTransition(() => {
      formAction(values);
    });
  }

  const vehicles = relatedData?.vehicles ?? [];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {data?.id && <input type="hidden" {...form.register("id")} value={data.id} />}

        <FormField
          control={form.control}
          name="vehicleId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Vehicle</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select vehicle" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {vehicles.map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.id}>
                      {vehicle.label ??
                        `${vehicle.plateNumber} — ${vehicle.brand} ${vehicle.model}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="SERVICE">Service</SelectItem>
                    <SelectItem value="REPAIR">Repair</SelectItem>
                    <SelectItem value="INSPECTION">Inspection</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(parseDateInput(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="cost"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cost</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="0.00"
                  value={
                    typeof field.value === "number"
                      ? field.value
                      : typeof field.value === "string"
                        ? parseFloat(field.value) || 0
                        : 0
                  }
                  onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Work performed, parts replaced, etc."
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Saving..." : type === "create" ? "Create maintenance" : "Save changes"}
        </Button>
      </form>
    </Form>
  );
}