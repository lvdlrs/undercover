import { vi } from "vitest";

// Replaces fetch in a test. Routes map a path to a JSON body or a text body.
export function stubFetch(routes: Record<string, unknown>) {
  const stub = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(
    (path) => {
      const body = routes[path];
      if (body === undefined) {
        return Promise.resolve(new Response("", { status: 404 }));
      }
      const text = typeof body === "string" ? body : JSON.stringify(body);
      return Promise.resolve(new Response(text));
    },
  );
  vi.stubGlobal("fetch", stub);
  return stub;
}
