"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { assignUserRole } from "@/lib/actions/user-management";
import { FormActionAlert } from "@/components/admin/forms/form-action-alert";
import { UserRoleProfileFields } from "@/components/admin/forms/user-role-profile-fields";
import {
  assignUserRoleInputSchema,
  type AssignUserRoleFormValues,
} from "@/lib/FormValidationSchema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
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
import { useState } from "react";

const defaultValues: AssignUserRoleFormValues = {
  identifier: "",
  role: "DRIVER",
  licenseNumber: "",
  experienceYears: undefined,
  companyName: "",
  address: "",
  vatNumber: "",
};

export function AssignUserRoleForm() {
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const form = useForm<AssignUserRoleFormValues>({
    resolver: zodResolver(assignUserRoleInputSchema),
    defaultValues,
  });

  const role = form.watch("role");

  const onSubmit = async (values: AssignUserRoleFormValues) => {
    setBanner(null);

    const payload = {
      ...values,
      identifier: values.identifier.trim(),
      vatNumber: values.vatNumber?.trim() || undefined,
    };

    try {
      const res = await assignUserRole(payload);
      if (res.success) {
        setBanner({ type: "success", text: res.message });
        form.reset(defaultValues);
      } else {
        setBanner({ type: "error", text: res.message });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to assign role";
      setBanner({ type: "error", text: message });
    }
  };

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Assign role to existing user</CardTitle>
        <CardDescription>
          Links a Clerk account to a TMS role and creates the matching profile.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {banner ? <FormActionAlert variant={banner.type} message={banner.text} /> : null}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-4">
            <FormField
              control={form.control}
              name="identifier"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>User identifier</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Email or username" />
                  </FormControl>
                  <FormDescription>Clerk email or username of the existing user.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="DRIVER">Driver</SelectItem>
                      <SelectItem value="CLIENT">Client</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {role === "DRIVER" || role === "CLIENT" ? <UserRoleProfileFields /> : null}
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Saving…" : "Assign role"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}