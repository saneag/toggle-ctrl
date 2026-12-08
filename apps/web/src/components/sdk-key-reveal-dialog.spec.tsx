import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { CreatedSdkKey } from "../types.js";
import { SdkKeyRevealDialog } from "./sdk-key-reveal-dialog.js";

const sdkKey: CreatedSdkKey = {
  id: "key-1",
  keyId: "abcDEF123456",
  type: "SERVER",
  label: "backend",
  key: "tc_server_abcDEF123456_secret",
  secretHint: "cret",
  allowedOrigins: [],
  expiresAt: null,
  lastUsedAt: null,
  usedFromBrowser: false,
  createdBy: "Morgan Admin",
  createdAt: "2026-10-24T10:00:00.000Z",
};

describe("SdkKeyRevealDialog", () => {
  it("shows the key and warns that it appears only once", () => {
    render(<SdkKeyRevealDialog onDone={vi.fn()} sdkKey={sdkKey} />);

    expect(screen.getByDisplayValue(sdkKey.key)).toBeInTheDocument();
    expect(screen.getByText(/You won't be able to see it again/)).toBeInTheDocument();
  });

  it("cannot be dismissed with Escape or a click outside", () => {
    const onDone = vi.fn();
    render(<SdkKeyRevealDialog onDone={onDone} sdkKey={sdkKey} />);

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("closes only after the user confirms they copied the key", () => {
    const onDone = vi.fn();
    render(<SdkKeyRevealDialog onDone={onDone} sdkKey={sdkKey} />);
    const done = screen.getByRole("button", { name: "Done" });

    expect(done).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "I copied this key" }));
    expect(done).toBeEnabled();
    fireEvent.click(done);

    expect(onDone).toHaveBeenCalledOnce();
  });
});
