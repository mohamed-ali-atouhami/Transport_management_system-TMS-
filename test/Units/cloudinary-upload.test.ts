import { describe, expect, it } from "vitest";
import {
  canRequestUploadSignature,
  isCloudinaryImageUrlForAccount,
  isValidUploadFolderPath,
} from "@/lib/cloudinary/upload-policy";

describe("cloudinary-upload (M1 PR8)", () => {
  it("validates folder paths under transport-management", () => {
    expect(isValidUploadFolderPath("transport-management/users")).toBe(true);
    expect(isValidUploadFolderPath("transport-management/other")).toBe(true);
    expect(isValidUploadFolderPath("../etc")).toBe(false);
  });

  it("allows only admins to sign allowed folders", () => {
    expect(canRequestUploadSignature("admin", "transport-management/users")).toBe(true);
    expect(canRequestUploadSignature("admin", "transport-management/vehicles")).toBe(true);
    expect(canRequestUploadSignature("admin", "transport-management/expenses")).toBe(true);
    expect(canRequestUploadSignature("driver", "transport-management/users")).toBe(false);
    expect(canRequestUploadSignature("client", "transport-management/users")).toBe(false);
    expect(canRequestUploadSignature("admin", "transport-management/secrets")).toBe(false);
  });

  it("accepts HTTPS URLs on res.cloudinary.com for the configured account", () => {
    const url =
      "https://res.cloudinary.com/demo/image/upload/v123/transport-management/users/photo.jpg";
    expect(isCloudinaryImageUrlForAccount(url, "demo")).toBe(true);
    expect(isCloudinaryImageUrlForAccount(url, "other")).toBe(false);
    expect(isCloudinaryImageUrlForAccount("https://evil.example/x", "demo")).toBe(false);
  });
});