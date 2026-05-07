import { z } from "zod";

export const ZendropCredentials = z.object({
  apiBaseUrl: z.string().url().default("https://api.zendrop.com"),
  apiKey: z.string().min(1),
});
export type ZendropCredentials = z.infer<typeof ZendropCredentials>;
