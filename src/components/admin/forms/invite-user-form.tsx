"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { inviteUser } from "@/lib/actions/user-management";
import { OneTimePasswordReveal } from "@/components/admin/dialogs/one-time-password-reveal";
import { FormActionAlert } from "@/components/admin/forms/form-action-alert";
import { UserRoleProfileFields } from "@/components/admin/forms/user-role-profile-fields";
import {
  inviteUserInputSchema,
  type InviteUserFormValues,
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

const defaultValues: InviteUserFormValues = {
  name: "",
  email: "",
  username: "",
  phone: "",
  role: "DRIVER",
  licenseNumber: "",
  experienceYears: undefined,
  companyName: "",
  address: "",
  vatNumber: "",
};

export function InviteUserForm() {
  const [oneTimePassword, setOneTimePassword] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const form = useForm<InviteUserFormValues>({
    resolver: zodResolver(inviteUserInputSchema),
    defaultValues,
  });

  const role = form.watch("role");

  const onSubmit = async (values: InviteUserFormValues) => {
    setBanner(null);
    setOneTimePassword(null);

    const payload = {
      ...values,
      email: values.email?.trim() || undefined,
      phone: values.phone?.trim() || undefined,
      vatNumber: values.vatNumber?.trim() || undefined,
    };

    try {
      const result = await inviteUser(payload);
      if (result.success) {
        setBanner({ type: "success", text: result.message });
        if (result.oneTimePassword) {
          setOneTimePassword(result.oneTimePassword);
        }
        form.reset(defaultValues);
      } else {
        setBanner({ type: "error", text: result.message });
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to invite user";
      setBanner({ type: "error", text: message });
    }
  };

  return (
    <>
      <OneTimePasswordReveal
        password={oneTimePassword}
        title="One-time password"
        description="Share this password with the new user securely. They must change it on first sign-in."
        onDismiss={() => setOneTimePassword(null)}
      />
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Invite new user</CardTitle>
          <CardDescription>
            Creates a Clerk account, database user, and role profile in one step.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {banner ? <FormActionAlert variant={banner.type} message={banner.text} /> : null}
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (optional)</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormDescription>
                        If omitted, a one-time password is shown to you after invite.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" />
                    </FormControl>
                    <FormDescription>Required for username/password sign-in.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone (optional)</FormLabel>
                    <FormControl>
                      <Input type="tel" {...field} value={field.value ?? ""} />
                    </FormControl>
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
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                      }}
                      value={field.value}
                    >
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
                  {form.formState.isSubmitting ? "Inviting…" : "Invite user"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </>
  );
}