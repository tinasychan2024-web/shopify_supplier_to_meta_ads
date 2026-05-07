import { PrismaClient } from "@prisma/client";

export type DbClient = PrismaClient;

let cached: PrismaClient | undefined;

export const createDbClient = (databaseUrl: string): PrismaClient => {
  return new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: ["warn", "error"],
  });
};

// Process-wide singleton for apps that boot once and live long.
export const getDbClient = (databaseUrl: string): PrismaClient => {
  if (!cached) {
    cached = createDbClient(databaseUrl);
  }
  return cached;
};

export const disconnectDbClient = async (): Promise<void> => {
  if (cached) {
    await cached.$disconnect();
    cached = undefined;
  }
};
