// Placeholder until M0-04 generates the OpenAPI contract and client.
export const API_VERSION = "v1";

export function apiPath(path: string): string {
  return `/${API_VERSION}/${path.replace(/^\/+/, "")}`;
}
