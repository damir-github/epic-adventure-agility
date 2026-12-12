import { expect } from "@jest/globals";
import request from "supertest";
import type { App } from "supertest/types.js";

import { CSRF_COOKIE, SESSION_COOKIE } from "../src/admin-auth/cookies.js";

/** Cookies of one browser. Supertest's cookie jar drops `Secure` cookies over http, so by hand. */
export class Browser {
  cookies = new Map<string, string>();

  constructor(private readonly http: () => App) {}

  get session(): string | undefined {
    return this.cookies.get(SESSION_COOKIE);
  }

  private headers(csrf: boolean): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.cookies.size > 0) {
      headers.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    }
    const token = this.cookies.get(CSRF_COOKIE);
    if (csrf && token) headers["X-CSRF-Token"] = token;
    return headers;
  }

  private store(res: request.Response): request.Response {
    const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
    for (const line of setCookie ?? []) {
      const [pair] = line.split(";");
      const index = pair!.indexOf("=");
      const name = pair!.slice(0, index);
      const value = pair!.slice(index + 1);
      if (value === "" || /expires=Thu, 01 Jan 1970/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return res;
  }

  post(path: string, body: object = {}, csrf = true): Call {
    return this.call(request(this.http()).post(path).set(this.headers(csrf)).send(body));
  }

  patch(path: string, body: object = {}, csrf = true): Call {
    return this.call(request(this.http()).patch(path).set(this.headers(csrf)).send(body));
  }

  put(path: string, body: object = {}, csrf = true): Call {
    return this.call(request(this.http()).put(path).set(this.headers(csrf)).send(body));
  }

  delete(path: string, csrf = true): Call {
    return this.call(request(this.http()).delete(path).set(this.headers(csrf)));
  }

  /** A multipart/form-data request with one file. */
  upload(method: "post" | "put", path: string, field: string, file: Buffer, name: string): Call {
    return this.call(
      request(this.http())[method](path).set(this.headers(true)).attach(field, file, name),
    );
  }

  get(path: string, csrf = true): Call {
    return this.call(request(this.http()).get(path).set(this.headers(csrf)));
  }

  private call(test: request.Test): Call {
    const stored = Promise.resolve(test).then((res) => this.store(res));
    return Object.assign(stored, {
      expect: async (status: number) => {
        const res = await stored;
        expect(res.status).toBe(status);
        return res;
      },
    });
  }
}

/** A request whose cookies are stored; `.expect(status)` like Supertest. */
export type Call = Promise<request.Response> & {
  expect(status: number): Promise<request.Response>;
};
