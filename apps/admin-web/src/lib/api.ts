// Phase 3 alpha session model: a `x-ssa-shop-id` header carrying either the
// shop UUID or shop domain. Set via the dev "Shop session" picker stored in
// localStorage. App Bridge session-token verification ships in Phase 3.5.

const SESSION_KEY = "ssa.shop.session";
const DEFAULT_SHOP_DOMAIN = "dev-store.myshopify.com";

export interface ShopSession {
  shopId: string;
}

export const getSession = (): ShopSession => {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      return JSON.parse(raw) as ShopSession;
    }
  } catch {
    // ignore
  }
  return { shopId: DEFAULT_SHOP_DOMAIN };
};

export const setSession = (session: ShopSession): void => {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`api error ${status}: ${typeof body === "object" ? JSON.stringify(body) : body}`);
  }
}

export const api = async <T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> => {
  const session = getSession();
  const res = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      "x-ssa-shop-id": session.shopId,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const parsed: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new ApiError(res.status, parsed);
  }
  return parsed as T;
};
