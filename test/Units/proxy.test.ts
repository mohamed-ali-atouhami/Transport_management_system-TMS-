import { describe, expect, it } from "vitest";
import { routeAccessMap } from "@/lib/settings";
import { resolveProxyRedirect } from "../helpers/proxy-routing";

describe("proxy routing (routeAccessMap)", () => {
  it("sends anonymous visitors on protected routes to /", () => {
    expect(resolveProxyRedirect("/admin", {})).toBe("/");
    expect(resolveProxyRedirect("/list/trips", {})).toBe("/");
  });

  it("sends signed-in users without a role claim to /onboarding", () => {
    expect(resolveProxyRedirect("/admin", { userId: "user_1" })).toBe("/onboarding");
  });

  it("sends wrong role to their own dashboard", () => {
    expect(resolveProxyRedirect("/admin", { userId: "user_1", role: "client" })).toBe("/client");
    expect(resolveProxyRedirect("/driver", { userId: "user_1", role: "admin" })).toBe("/admin");
  });

  it("allows matching roles through", () => {
    expect(resolveProxyRedirect("/admin", { userId: "user_1", role: "admin" })).toBeNull();
    expect(resolveProxyRedirect("/list/trips/abc", { userId: "u", role: "driver" })).toBeNull();
  });

  it("covers every routeAccessMap entry with an allowed role", () => {
    for (const [route, roles] of Object.entries(routeAccessMap)) {
      const samplePath = route.replace("(.*)", "/sample");
      const role = roles[0];
      expect(resolveProxyRedirect(samplePath, { userId: "u", role })).toBeNull();
    }
  });
});