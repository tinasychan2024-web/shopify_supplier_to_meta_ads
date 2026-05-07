export interface MetaOAuthConfig {
  appId: string;
  appSecret: string;
  redirectUrl: string;
  scopes: string[];
}

export const buildMetaInstallUrl = (cfg: MetaOAuthConfig, state: string): string => {
  const url = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  url.searchParams.set("client_id", cfg.appId);
  url.searchParams.set("redirect_uri", cfg.redirectUrl);
  url.searchParams.set("scope", cfg.scopes.join(","));
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");
  return url.toString();
};

export const exchangeMetaCode = async (
  _cfg: MetaOAuthConfig,
  _code: string,
): Promise<{ accessToken: string; expiresIn: number | null }> => {
  throw new Error("@ssa/meta-graph: exchangeMetaCode not implemented in Phase 2");
};
