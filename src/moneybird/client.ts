import { fetch, FormData, type BodyInit } from 'undici';
import { log } from '../logger.js';

export type MoneybirdClientOptions = {
  token: string;
  baseUrl: string;
  defaultAdministrationId?: string;
};

export class MoneybirdError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'MoneybirdError';
    this.status = status;
    this.body = body;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  query?: Record<string, string | number | boolean | undefined>;
  json?: unknown;
  form?: FormData;
  administrationId?: string;
  /** Skip prefixing the administration_id (for /administrations.json itself). */
  skipAdministration?: boolean;
};

export class MoneybirdClient {
  private token: string;
  private baseUrl: string;
  private defaultAdministrationId?: string;

  constructor(opts: MoneybirdClientOptions) {
    this.token = opts.token;
    this.baseUrl = opts.baseUrl.replace(/\/$/, '');
    this.defaultAdministrationId = opts.defaultAdministrationId;
  }

  /**
   * Generic request method. All Moneybird endpoints except /administrations
   * are scoped to an administration: /api/v2/{administration_id}/{path}.json
   */
  async request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';

    let url: string;
    if (options.skipAdministration) {
      url = `${this.baseUrl}/${path.replace(/^\//, '')}`;
    } else {
      const adminId = options.administrationId ?? this.defaultAdministrationId;
      if (!adminId) {
        throw new MoneybirdError(
          'Geen administration_id meegegeven én MONEYBIRD_ADMINISTRATION_ID niet gezet in .env. ' +
            'Roep eerst list_administrations aan en geef het ID mee, of zet het in je .env.',
          400,
          null,
        );
      }
      url = `${this.baseUrl}/${adminId}/${path.replace(/^\//, '')}`;
    }

    if (options.query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== null) params.append(k, String(v));
      }
      const qs = params.toString();
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: 'application/json',
      'User-Agent': 'moneybird-mcp/0.1.0',
    };

    let body: BodyInit | undefined;
    if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    } else if (options.form) {
      // undici sets multipart Content-Type with boundary automatically
      body = options.form as unknown as BodyInit;
    }

    log.debug('moneybird.request', { method, url });

    const res = await this.fetchWithRetry(url, { method, headers, body });

    const text = await res.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!res.ok) {
      let message = `Moneybird API ${res.status} ${res.statusText}`;
      if (payload && typeof payload === 'object' && 'error' in payload) {
        message = String((payload as Record<string, unknown>).error);
      } else if (typeof payload === 'string' && payload.length > 0) {
        message = payload;
      }
      throw new MoneybirdError(message, res.status, payload);
    }

    return payload as T;
  }

  /** Retry on 429 + 5xx with exponential backoff (max 4 tries). */
  private async fetchWithRetry(
    url: string,
    init: { method: string; headers: Record<string, string>; body?: BodyInit },
  ): Promise<Awaited<ReturnType<typeof fetch>>> {
    const maxAttempts = 4;
    let attempt = 0;
    let lastError: unknown;
    while (attempt < maxAttempts) {
      attempt++;
      try {
        const res = await fetch(url, init);
        if (res.status === 429 || res.status >= 500) {
          const wait = Number(res.headers.get('retry-after')) * 1000 || 500 * 2 ** (attempt - 1);
          log.warn(`Retry ${attempt}/${maxAttempts} after ${wait}ms (status ${res.status})`);
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, wait));
            continue;
          }
        }
        return res;
      } catch (e) {
        lastError = e;
        const wait = 500 * 2 ** (attempt - 1);
        log.warn(`Network error, retry ${attempt}/${maxAttempts} after ${wait}ms`, { e: String(e) });
        if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, wait));
      }
    }
    throw lastError ?? new Error('fetchWithRetry: out of attempts');
  }
}
