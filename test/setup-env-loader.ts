import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnvWithoutDatabaseUrls() {
  for (const file of [".env", ".env.local"]) {
    const envPath = resolve(process.cwd(), file);
    if (!existsSync(envPath)) continue;
    const envFile = readFileSync(envPath, "utf8");
    for (const line of envFile.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separator = trimmed.indexOf("=");
      if (separator === -1) continue;
      const key = trimmed.slice(0, separator).trim();
      if (key === "DATABASE_URL" || key === "DATABASE_URL_UNPOOLED") continue;
      let value = trimmed.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}