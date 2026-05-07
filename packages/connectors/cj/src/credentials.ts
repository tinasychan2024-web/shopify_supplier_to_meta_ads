import { z } from "zod";

export const CJCredentials = z.object({
  apiBaseUrl: z.string().url().default("https://developers.cjdropshipping.com/api2.0/v1"),
  email: z.string().email(),
  apiKey: z.string().min(1),
});
export type CJCredentials = z.infer<typeof CJCredentials>;
