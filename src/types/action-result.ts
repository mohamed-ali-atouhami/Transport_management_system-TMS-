/** `useActionState` / form actions that return `{ success, error }` (initial `error` is `false`). */
export type FormActionState = {
  success: boolean;
  error: boolean | string;
};

export const initialFormActionState: FormActionState = {
  success: false,
  error: false,
};

export type FormActionFailure = { success: false; error: string };
export type FormActionSuccess = { success: true; error: false };
export type FormActionResult = FormActionSuccess | FormActionFailure;

export function formActionOk(): FormActionSuccess {
  return { success: true, error: false };
}

export function formActionFail(error: string): FormActionFailure {
  return { success: false, error };
}

/** Server actions that surface outcomes with `message` (e.g. invite user). */
export type MessageActionFailure = { success: false; message: string };
export type MessageActionSuccess = { success: true; message: string };
export type MessageActionResult = MessageActionSuccess | MessageActionFailure;

export function messageActionOk(message: string): MessageActionSuccess {
  return { success: true, message };
}

export function messageActionFail(message: string): MessageActionFailure {
  return { success: false, message };
}