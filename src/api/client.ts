import axios from "axios";
import { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
export function interpolate(minute: number, elapsed: number, speed: number) {
  return Math.min(
    1019,
    minute + Math.floor((Math.max(0, Math.min(elapsed, 35000)) * speed) / 1000),
  );
}
export const online = import.meta.env.VITE_DATA_MODE !== "mock";
export const queries = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
export const http = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (globalThis.location?.protocol ?? "http:") +
      "//" +
      (globalThis.location?.hostname ?? "localhost") +
      ":8080/api/v1",
  withCredentials: true,
  timeout: 14000,
  headers: { "X-PO-CSRF": "1" },
});
export const userSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  is_guest: z.boolean(),
});
export type User = z.infer<typeof userSchema>;
const session = z.object({ access_token: z.string(), user: userSchema });
let access = "",
  flight: Promise<User> | undefined;
export function clear() {
  access = "";
  queries.clear();
}
export async function login(endpoint: string, data?: unknown) {
  const result = session.parse(
    (await http.post("auth/" + endpoint, data)).data.data,
  );
  access = result.access_token;
  return result.user;
}
export function refresh() {
  flight ??= (async () =>
    globalThis.navigator?.locks
      ? await navigator.locks.request("po-session-refresh", () =>
          login("refresh"),
        )
      : login("refresh"))().finally(() => {
    flight = undefined;
  });
  return flight;
}
http.interceptors.request.use((cfg) => {
  if (access) cfg.headers.Authorization = "Bearer " + access;
  return cfg;
});
http.interceptors.response.use(
  (x) => x,
  async (err) => {
    const cfg = err.config;
    if (
      err.response?.status === 401 &&
      cfg &&
      !cfg.retried &&
      ![
        "auth/login",
        "auth/register",
        "auth/refresh",
        "auth/logout",
        "auth/guest",
      ].includes(cfg.url)
    ) {
      cfg.retried = true;
      if (cfg.headers.Authorization === "Bearer " + access) await refresh();
      return http.request(cfg);
    }
    throw err;
  },
);
export const envelope = z.object({
  success: z.literal(true),
  data: z.unknown(),
  meta: z.object({ total_pages: z.number() }).optional(),
});
export function explain(e: unknown) {
  if (axios.isAxiosError(e)) {
    if (!e.response)
      return "Connection lost. Check your company network and retry.";
    if (e.response.status === 401)
      return "Session expired or invalid credentials. Please sign in again.";
    if (e.response.data?.error?.code === "STALE_VERSION")
      return "This save changed in another tab. Reload the server copy to continue.";
    return (
      e.response.data?.error?.code?.replaceAll("_", " ") ??
      "Unable to synchronize game data."
    );
  }
  return e instanceof Error && !(e instanceof z.ZodError)
    ? e.message
    : "Invalid server response.";
}
export const slotSchema = z.object({
  id: z.uuid(),
  version: z.number().int(),
  save_name: z.string(),
  slot_number: z.number().int(),
  current_day: z.number(),
  current_minute: z.number(),
  difficulty: z.string(),
  imported: z.boolean(),
  campaign: z.string().optional(),
  last_saved_at: z.string().optional(),
});
export type Slot = z.infer<typeof slotSchema>;
export async function saves() {
  return queries.fetchQuery({
    queryKey: ["saves"],
    staleTime: 0,
    queryFn: async ({ signal }) =>
      slotSchema.array().parse((await http.get("saves", { signal })).data.data),
  });
}
export async function command(
  url: string,
  method: string,
  data?: unknown,
  version?: number,
  key = crypto.randomUUID(),
) {
  return queries
    .getMutationCache()
    .build(queries, {
      mutationKey: [url],
      mutationFn: async () => {
        const res = await http.request({
          url,
          method,
          data,
          headers: { "If-Match": version, "Idempotency-Key": key },
        });
        return res.status === 204 ? null : envelope.parse(res.data).data;
      },
    })
    .execute(undefined);
}
export function page<T>(
  sid: string,
  path: string,
  schema: z.ZodType<T>,
  all = true,
) {
  return queries.fetchQuery({
    queryKey: [sid, path],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const rows: T[] = [];
      for (let i = 1; i <= 100; i++) {
        const res = envelope.parse(
          (
            await http.get("saves/" + sid + "/" + path, {
              signal,
              params: { limit: 100, page: i },
            })
          ).data,
        );
        rows.push(...schema.array().parse(res.data));
        if (!all || i >= (res.meta?.total_pages ?? 1)) break;
      }
      return rows;
    },
  });
}
