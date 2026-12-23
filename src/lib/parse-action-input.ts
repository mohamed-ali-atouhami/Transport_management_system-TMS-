import { z } from "zod";
import { entityIdSchema } from "@/lib/FormValidationSchema";

export function formatZodError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (issue?.message) return issue.message;
  return "Invalid input";
}

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function parseActionInput<T extends z.ZodType>(
  schema: T,
  data: unknown,
): ParseResult<z.infer<T>> {
  const result = schema.safeParse(data);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: formatZodError(result.error) };
}

const formIdSchema = z.object({
  id: entityIdSchema,
});

export function parseFormDataId(
  formData: FormData,
  field = "id",
): ParseResult<{ id: string }> {
  const raw = formData.get(field);
  return parseActionInput(formIdSchema, { id: raw });
}