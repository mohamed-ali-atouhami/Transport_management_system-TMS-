/**
 * Prisma client for standalone scripts (Prisma 7 + pg adapter).
 * Loads .env and uses DATABASE_URL.
 */
import { config as loadEnv } from "dotenv";

loadEnv();

export { prisma } from "../src/lib/prisma";