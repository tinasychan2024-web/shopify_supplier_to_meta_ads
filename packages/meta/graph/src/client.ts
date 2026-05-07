export interface MetaGraphClientOptions {
  apiVersion: string; // e.g. "v21.0"
  accessToken: string;
}

export interface GraphError {
  code: string;
  message: string;
  type?: string;
  fbtrace_id?: string;
}

export class MetaGraphClient {
  constructor(private readonly opts: MetaGraphClientOptions) {}

  url(path: string): string {
    const trimmed = path.startsWith("/") ? path : `/${path}`;
    return `https://graph.facebook.com/${this.opts.apiVersion}${trimmed}`;
  }

  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${this.opts.accessToken}`);
    if (init?.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const res = await fetch(this.url(path), { ...init, headers });
    const text = await res.text();
    const body: unknown = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const error = (body as { error?: GraphError }).error ?? {
        code: String(res.status),
        message: res.statusText,
      };
      throw Object.assign(new Error(`meta graph ${res.status}: ${error.message}`), {
        graphError: error,
      });
    }
    return body as T;
  }
}
