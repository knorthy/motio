export const API = process.env.NEXT_PUBLIC_BOOTH_API ?? "http://localhost:8787";

// A JSON request to the backend. Errors carry a sentence that can be shown to the person.
export async function call<T>(path: string, method = "GET", body?: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(new URL(path, API), {
    method,
    cache: "no-store",
    headers: body || headers ? { ...(body ? { "Content-Type": "application/json" } : {}), ...headers } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (!response) throw new Error("Can't reach the booth. Check your connection and try again.");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}
