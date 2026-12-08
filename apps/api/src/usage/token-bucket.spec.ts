import { TokenBucketLimiter } from "./token-bucket.js";

function makeLimiter(ratePerSecond: number, burst: number) {
  const clock = { now: 0 };
  const limiter = new TokenBucketLimiter({ ratePerSecond, burst }, () => clock.now);
  return { limiter, clock };
}

describe("TokenBucketLimiter", () => {
  it("allows a burst and then denies", () => {
    const { limiter } = makeLimiter(1, 3);
    for (let index = 0; index < 3; index += 1) expect(limiter.take("a").allowed).toBe(true);
    expect(limiter.take("a").allowed).toBe(false);
  });

  it("keeps buckets separate per key", () => {
    const { limiter } = makeLimiter(1, 1);
    limiter.take("a");
    expect(limiter.take("b").allowed).toBe(true);
  });

  it("refills over time but never above the burst", () => {
    const { limiter, clock } = makeLimiter(2, 4);
    for (let index = 0; index < 4; index += 1) limiter.take("a");
    clock.now = 1000;
    expect(limiter.available("a")).toBeCloseTo(2);
    clock.now = 60_000;
    expect(limiter.available("a")).toBe(4);
  });

  it("reports whole seconds to wait", () => {
    const { limiter } = makeLimiter(0.5, 1);
    limiter.take("a");
    expect(limiter.take("a")).toEqual({ allowed: false, retryAfterSeconds: 2 });
  });

  it("removes idle buckets on sweep", () => {
    const { limiter, clock } = makeLimiter(1, 2);
    limiter.take("a");
    clock.now = 11 * 60_000;
    limiter.sweep(10 * 60_000);
    expect(limiter.available("a")).toBe(2);
  });
});
