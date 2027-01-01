"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import {
  clientSelfServiceProfileSchema,
  type ClientSelfServiceProfileInput,
} from "@/lib/FormValidationSchema";
import { updateMyClientProfile } from "@/lib/actions/client-actions";
import { toast } from "sonner";
import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export type ClientSelfServiceProfileInitial = {
  address: string;
  phone: string | null;
  email: string | null;
  companyName: string;
};

type Props = {
  initial: ClientSelfServiceProfileInitial;
  onSuccess?: () => void;
  showCancel?: boolean;
  onCancel?: () => void;
};

export function ClientSelfServiceProfileForm({
  initial,
  onSuccess,
  showCancel,
  onCancel,
}: Props) {
  const form = useForm<ClientSelfServiceProfileInput>({
    resolver: zodResolver(clientSelfServiceProfileSchema),
    defaultValues: {
      address: initial.address,
      phone: initial.phone ?? "",
      email: initial.email ?? "",
    },
  });

  const [isPending, startTransition] = useTransition();
  const [state, formAction] = useActionState(updateMyClientProfile, {
    success: false,
    error: false,
  });
  const router = useRouter();

  useEffect(() => {
    if (state?.success === true) {
      toast.success("Profile updated successfully");
      if (onSuccess) {
        onSuccess();
      } else {
        router.refresh();
      }
    } else if (state?.error) {
      toast.error(String(state.error));
    }
  }, [state, router, onSuccess]);

  function onSubmit(values: ClientSelfServiceProfileInput) {
    startTransition(() => {
      formAction(values);
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{initial.companyName}</span>
          {" — "}
          company name and VAT are managed by your administrator.
        </p>

        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Business address</FormLabel>
              <FormControl>
                <Textarea rows={3} placeholder="Street, city, country…" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    placeholder="Contact phone"
                    {...field}
                    value={field.value ?? ""}
                  />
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
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="Contact email"
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormDescription>
                  Used for sign-in when set. Leave empty only if you sign in with a username.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          {showCancel && onCancel ? (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Form>
  );
}