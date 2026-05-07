import { randomBytes } from "node:crypto";

export interface ShopifyAppConfig {
  apiKey: string;
  apiSecret: string;
  scopes: string[];
  appUrl: string;
  redirectPath: string;
}

export interface InstallUrlInput {
  shopDomain: string;
  state: string;
}

export const newOAuthState = (): string => randomBytes(24).toString("hex");

export const buildInstallUrl = (cfg: ShopifyAppConfig, input: InstallUrlInput): string => {
  const url = new URL(`https://${input.shopDomain}/admin/oauth/authorize`);
  url.searchParams.set("client_id", cfg.apiKey);
  url.searchParams.set("scope", cfg.scopes.join(","));
  url.searchParams.set("redirect_uri", `${cfg.appUrl}${cfg.redirectPath}`);
  url.searchParams.set("state", input.state);
  return url.toString();
};

// Phase 3 will implement: code -> access_token via POST {shopDomain}/admin/oauth/access_token.
export interface ExchangeCodeInput {
  shopDomain: string;
  code: string;
}

export interface ExchangeCodeResult {
  accessToken: string;
  scope: string[];
}

export const exchangeCode = async (
  _cfg: ShopifyAppConfig,
  _input: ExchangeCodeInput,
): Promise<ExchangeCodeResult> => {
  throw new Error("@ssa/shopify: exchangeCode not implemented in Phase 2");
};
