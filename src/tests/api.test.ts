import { afterEach, describe, it, expect, vi } from "vitest";
import {
  envelope,
  refresh,
  interpolate,
  queries,
  clear,
  http,
  explain,
  slotSchema,
} from "../api/client";
import { AxiosError } from "axios";
afterEach(() => {
  clear();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe("API contracts", () => {
  it("rejects error envelopes and malformed save IDs", () => {
    expect(envelope.safeParse({ success: false, data: [] }).success).toBe(
      false,
    );
    expect(slotSchema.safeParse({ id: "not-a-uuid" }).success).toBe(false);
    expect(
      envelope.parse({ success: true, data: [], meta: { total_pages: 0 } })
        .data,
    ).toEqual([]);
  });
  it("restores one shared session for concurrent callers", async () => {
    const user = { id: crypto.randomUUID(), username: "Guest", is_guest: true };
    const post = vi
      .spyOn(http, "post")
      .mockResolvedValue({ data: { data: { user, access_token: "short" } } });
    const [a, b] = await Promise.all([refresh(), refresh()]);
    expect(post).toHaveBeenCalledOnce();
    expect(a).toEqual(user);
    expect(b).toEqual(user);
  });
  it("distinguishes an in-flight read from a network failure", async () => {
    const pending = queries.fetchQuery({
      queryKey: ["sample"],
      retry: false,
      queryFn: async () => {
        throw new AxiosError("network");
      },
    });
    expect(queries.isFetching()).toBe(1);
    await expect(pending).rejects.toThrow("network");
    expect(queries.getQueryState(["sample"])?.status).toBe("error");
    expect(explain(new AxiosError())).toContain("Connection lost");
  });
  it("invalidates one save and clears all on logout", async () => {
    for (const id of ["a", "b"]) queries.setQueryData([id, "emails"], [id]);
    await queries.invalidateQueries({ queryKey: ["a"] });
    expect(queries.getQueryState(["a", "emails"])?.isInvalidated).toBe(true);
    expect(queries.getQueryState(["b", "emails"])?.isInvalidated).toBe(false);
    clear();
    expect(queries.getQueryData(["b", "emails"])).toBeUndefined();
  });
  it("bounds interpolation by the lease and waits for confirmed close", () => {
    expect(interpolate(480, 500, 4)).toBe(482);
    expect(interpolate(480, 65000, 1)).toBe(515);
    expect(interpolate(1018, 10000, 4)).toBe(1019);
  });
  it("allows explicit mock mode", async () => {
    vi.stubEnv("VITE_DATA_MODE", "mock");
    vi.resetModules();
    expect((await import("../api/client")).online).toBe(false);
  });
});
