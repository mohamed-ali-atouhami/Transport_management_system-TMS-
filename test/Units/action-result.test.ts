import { describe, expect, it } from "vitest";
import {
  formActionFail,
  formActionOk,
  initialFormActionState,
  messageActionFail,
  messageActionOk,
} from "@/types/action-result";

describe("action-result (M2 e)", () => {
  it("provides a stable initial form state", () => {
    expect(initialFormActionState).toEqual({ success: false, error: false });
  });

  it("builds form success and failure results", () => {
    expect(formActionOk()).toEqual({ success: true, error: false });
    expect(formActionFail("Bad input")).toEqual({ success: false, error: "Bad input" });
  });

  it("builds message-based results", () => {
    expect(messageActionOk("Done")).toEqual({ success: true, message: "Done" });
    expect(messageActionFail("Nope")).toEqual({ success: false, message: "Nope" });
  });
});