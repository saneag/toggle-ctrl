import { describe, expect, it } from "vitest";

import { scrollbarToneForRgb } from "./overlay-scrollbars.js";

describe("scrollbarToneForRgb", () => {
  it("uses a light scrollbar on dark backgrounds and a dark one on light backgrounds", () => {
    expect(scrollbarToneForRgb(20, 20, 40)).toBe("light");
    expect(scrollbarToneForRgb(255, 255, 255)).toBe("dark");
    expect(scrollbarToneForRgb(238, 244, 243)).toBe("dark");
  });
});
