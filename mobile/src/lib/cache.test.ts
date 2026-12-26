import { beforeEach, describe, expect, it, vi } from "vitest";

// The phone app's saved screens (cache.ts), with a pretend file.
let file: string | null = null;
vi.mock("expo-constants", () => ({ default: { expoConfig: { version: "1" } } }));
vi.mock("expo-file-system", () => ({
  Paths: { cache: "" },
  File: class {
    get exists() {
      return file !== null;
    }
    textSync = () => file;
    writeSync = (t: string) => void (file = t);
    delete = () => void (file = null);
  },
}));
vi.mock("react-native", () => ({ Platform: { OS: "android" }, AppState: { addEventListener: () => {} } }));

const start = async () => {
  vi.resetModules();
  return import("./cache");
};
const G = "/api/v1/groups/g1";

describe("saved screens", () => {
  beforeEach(() => {
    file = null;
    vi.useFakeTimers();
  });

  const saved = async () => {
    const c = await start();
    c.openCache("ana");
    c.writeCache(`${G}?show=30`, { n: 1 }, c.currentGeneration(), "ana");
    vi.advanceTimersByTime(1500);
    return c;
  };

  it("are there after the app is closed, but count as out of date", async () => {
    await saved();
    const c = await start();
    expect(c.savedOwner()).toBe("ana");
    c.openCache("ana");
    expect(c.readCache(`${G}?show=30`)).toEqual({ n: 1 });
    expect(c.readCache(`${G}?show=30`, 60_000)).toBeNull();
  });

  it("are never shown to someone else, and are wiped on sign-out", async () => {
    const c = await saved();
    c.openCache("ben");
    expect(c.readCache(`${G}?show=30`)).toBeNull();
    expect(file).toBeNull();
    c.writeCache(G, { late: true }, 99, "ana"); // ana's request finishing late
    expect(c.readCache(G)).toBeNull();
    c.writeCache(G, { ben: 1 }, c.currentGeneration(), "ben");
    c.openCache(null);
    vi.advanceTimersByTime(5000);
    expect(file).toBeNull();
  });

  it("don't fill in forms after a change, and an overtaken answer doesn't win", async () => {
    const c = await saved();
    const before = c.currentGeneration();
    expect(c.readCache(`${G}?show=30`, 60_000)).toEqual({ n: 1 });
    c.invalidate();
    expect(c.readCache(`${G}?show=30`, 60_000)).toBeNull();
    c.writeCache(`${G}?show=30`, { n: 2 }, c.currentGeneration(), "ana");
    expect(c.writeCache(`${G}?show=30`, { n: 1 }, before, "ana")).toEqual({ n: 2 });
  });

  it("forget a whole group when it's gone, but not when only one expense is", async () => {
    const c = await saved();
    const put = (p: string) => c.writeCache(p, { p }, c.currentGeneration(), "ana");
    put(`${G}/chat`);
    put(`${G}/expenses/e1`);
    put("/api/v1/groups/g12");
    c.dropCache(`${G}/expenses/e1`);
    expect(c.readCache(`${G}/expenses/e1`)).toBeNull();
    expect(c.readCache(`${G}/chat`)).not.toBeNull();
    c.dropCache(`${G}?show=30`);
    expect(c.readCache(`${G}/chat`)).toBeNull();
    expect(c.readCache("/api/v1/groups/g12")).not.toBeNull();
  });
});
