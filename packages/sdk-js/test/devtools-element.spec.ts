// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createClient } from "../src/client.js";
import { mountDevtools } from "../src/devtools/index.js";
import { memoryStorage } from "../src/storage.js";
import { installLocalStorage } from "./helpers.js";

function panelRoot(): ShadowRoot {
  return document.querySelector("toggle-ctrl-devtools")!.shadowRoot!;
}

function find<T extends Element>(selector: string): T {
  return panelRoot().querySelector<T>(selector)!;
}

function buttonByText(text: string): HTMLButtonElement {
  const found = [...panelRoot().querySelectorAll("button")].find((b) => b.textContent === text);
  return found!;
}

function rowNames(): string[] {
  return [...panelRoot().querySelectorAll(".row .name")].map((node) => node.textContent ?? "");
}

beforeEach(() => {
  installLocalStorage();
  window.localStorage.setItem("toggleCtrlDevtools", "1");
});

afterEach(() => {
  window.localStorage.clear();
  delete (globalThis as { __TOGGLE_CTRL__?: unknown }).__TOGGLE_CTRL__;
  document.body.replaceChildren();
});

async function setup(defaults = { alpha: false, beta: true }) {
  const client = createClient({ defaults, storage: memoryStorage() });
  await client.ready();
  mountDevtools();
  return client;
}

describe("devtools element", () => {
  it("mounts once and opens and closes with the launcher and Escape", async () => {
    await setup();
    mountDevtools();
    expect(document.querySelectorAll("toggle-ctrl-devtools")).toHaveLength(1);
    expect(find<HTMLElement>(".panel").hidden).toBe(true);
    find<HTMLButtonElement>(".launcher").click();
    expect(find<HTMLElement>(".panel").hidden).toBe(false);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(find<HTMLElement>(".panel").hidden).toBe(true);
  });

  it("lists flags sorted with source badges", async () => {
    await setup();
    expect(rowNames()).toEqual(["alpha", "beta"]);
    expect(find(".row .source").textContent).toBe("Default");
  });

  it("flips a flag and notifies subscribers", async () => {
    const client = await setup();
    let calls = 0;
    client.subscribe(() => calls++);
    find<HTMLButtonElement>('button[aria-label="alpha"]').click();
    expect(client.isEnabled("alpha")).toBe(true);
    expect(calls).toBeGreaterThan(0);
    expect(find('button[aria-label="alpha"]').getAttribute("aria-checked")).toBe("true");
    expect(find(".row .source").textContent).toBe("Override");
    expect(find(".badge").textContent).toBe("1");
  });

  it("keeps focus on the switch after flipping it", async () => {
    await setup();
    const toggle = find<HTMLButtonElement>('button[aria-label="alpha"]');
    toggle.focus();
    toggle.click();
    expect(panelRoot().activeElement?.getAttribute("aria-label")).toBe("alpha");
  });

  it("resets one override and all overrides", async () => {
    const client = await setup();
    client.overrides.set("alpha", true);
    client.overrides.set("beta", false);
    find<HTMLButtonElement>('button[aria-label="Reset alpha"]').click();
    expect(client.getDetails("alpha").source).toBe("default");
    buttonByText("Reset all overrides").click();
    expect(client.getDetails("beta").source).toBe("default");
  });

  it("filters rows with the search box", async () => {
    await setup();
    const input = find<HTMLInputElement>('input[type="search"]');
    input.value = "BET";
    input.dispatchEvent(new Event("input"));
    expect(rowNames()).toEqual(["beta"]);
  });

  it("adds a flag in local mode", async () => {
    const client = await setup();
    find<HTMLInputElement>('input[aria-label="New flag name"]').value = "gamma";
    buttonByText("Add flag").click();
    expect(client.isEnabled("gamma")).toBe(true);
    expect(rowNames()).toContain("gamma");
  });

  it("shows a client selector only with several clients", async () => {
    await setup();
    expect(find<HTMLElement>('select[aria-label="Client"]').hidden).toBe(true);
    createClient({ defaults: { other: true }, storage: memoryStorage() });
    const select = find<HTMLSelectElement>('select[aria-label="Client"]');
    expect(select.hidden).toBe(false);
    select.value = "1";
    select.dispatchEvent(new Event("change"));
    expect(rowNames()).toEqual(["other"]);
  });

  it("stores the launcher corner", async () => {
    await setup();
    buttonByText("Move").click();
    expect(document.querySelector("toggle-ctrl-devtools")!.getAttribute("data-corner")).toBe(
      "bottom-left",
    );
    expect(window.localStorage.getItem("toggle-ctrl:v1:devtools-corner")).toBe("bottom-left");
  });
});
