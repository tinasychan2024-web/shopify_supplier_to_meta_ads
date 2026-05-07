import { z } from "zod";

export const SpocketCredentials = z.object({
  apiBaseUrl: z.string().url().default("https://api.spocket.co"),
  apiKey: z.string().min(1),
});
export type SpocketCredentials = z.infer<typeof SpocketCredentials>;
