import { asyncStorageAdapter } from "../src/index.js";

describe("asyncStorageAdapter", () => {
  it("forwards calls to AsyncStorage", async () => {
    const storage = {
      getItem: jest.fn().mockResolvedValue("value"),
      setItem: jest.fn().mockResolvedValue(undefined),
      removeItem: jest.fn().mockResolvedValue(undefined),
    };
    const adapter = asyncStorageAdapter(storage);
    expect(await adapter.getItem("a")).toBe("value");
    await adapter.setItem("a", "b");
    await adapter.removeItem("a");
    expect(storage.getItem).toHaveBeenCalledWith("a");
    expect(storage.setItem).toHaveBeenCalledWith("a", "b");
    expect(storage.removeItem).toHaveBeenCalledWith("a");
  });

  it("survives AsyncStorage errors", async () => {
    const failure = () => Promise.reject(new Error("disk full"));
    const adapter = asyncStorageAdapter({
      getItem: failure,
      setItem: failure,
      removeItem: failure,
    });
    expect(await adapter.getItem("a")).toBeNull();
    await expect(adapter.setItem("a", "b")).resolves.toBeUndefined();
    await expect(adapter.removeItem("a")).resolves.toBeUndefined();
  });
});
