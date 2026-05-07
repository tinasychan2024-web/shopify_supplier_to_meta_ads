import { z } from "zod";

export const AutoDSCredentials = z.object({
  apiBaseUrl: z.string().url().default("https://api.autods.com"),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
});
export type AutoDSCredentials = z.infer<typeof AutoDSCredentials>;
