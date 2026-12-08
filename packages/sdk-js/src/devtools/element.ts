import { clientsChangedEvent, getClients } from "../devtools-registry.js";
import { storageKeys } from "../keys.js";
import type { ClientStatus, DevtoolsEntry, DevtoolsRow } from "../types.js";
import { buildRows } from "./rows.js";
import { applyStyles } from "./styles.js";

export const elementName = "toggle-ctrl-devtools";

const corners = ["bottom-right", "bottom-left", "top-left", "top-right"];

const statusLabels: Record<ClientStatus, string> = {
  loading: "loading",
  ready: "connected",
  stale: "cached",
  local: "local",
  error: "error",
};

const sourceLabels = {
  override: "Override",
  server: "Server",
  cache: "Cached",
  default: "Default",
  missing: "None",
};

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const element = create("button", "text", label);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

function readCorner(): string {
  try {
    const stored = window.localStorage.getItem(storageKeys.corner);
    return stored && corners.includes(stored) ? stored : corners[0]!;
  } catch {
    return corners[0]!;
  }
}

export class ToggleCtrlDevtools extends HTMLElement {
  private open = false;
  private search = "";
  private selected = 0;
  private unsubscribe: (() => void) | undefined;
  private subscribedTo: DevtoolsEntry | undefined;
  private reasons = new Map<DevtoolsEntry, Record<string, string>>();

  private launcher = create("button", "launcher", "TC");
  private badge = create("span", "badge");
  private panel = create("section", "panel");
  private summary = create("span", "meta");
  private clientSelect = create("select");
  private searchInput = create("input");
  private addBox = create("div", "add");
  private addInput = create("input");
  private list = create("ul", "list");

  connectedCallback(): void {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: "open" });
    applyStyles(root);
    this.setAttribute("data-corner", readCorner());

    this.launcher.type = "button";
    this.launcher.setAttribute("aria-label", "Toggle Ctrl devtools");
    this.launcher.setAttribute("aria-expanded", "false");
    this.launcher.addEventListener("click", () => this.setOpen(!this.open));
    this.badge.hidden = true;
    this.launcher.append(this.badge);

    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-label", "Toggle Ctrl devtools");
    this.panel.hidden = true;

    this.clientSelect.setAttribute("aria-label", "Client");
    this.clientSelect.addEventListener("change", () => {
      this.selected = Number(this.clientSelect.value);
      this.render();
    });
    const header = create("div", "header");
    header.append(
      create("span", "title", "Toggle Ctrl"),
      this.summary,
      this.clientSelect,
      button("Move", () => this.moveLauncher()),
      button("Close", () => this.setOpen(false)),
    );

    const searchBox = create("div", "search");
    this.searchInput.type = "search";
    this.searchInput.placeholder = "Search flags";
    this.searchInput.setAttribute("aria-label", "Search flags");
    this.searchInput.addEventListener("input", () => {
      this.search = this.searchInput.value;
      this.renderList();
    });
    searchBox.append(this.searchInput);

    this.addInput.placeholder = "New flag name";
    this.addInput.setAttribute("aria-label", "New flag name");
    this.addBox.append(
      this.addInput,
      button("Add flag", () => this.addFlag()),
    );

    const footer = create("div", "footer");
    footer.append(
      button("Reset all overrides", () => this.current()?.client.overrides.clearAll()),
      create("p", "note", "Overrides only affect this browser."),
    );

    this.panel.append(header, searchBox, this.addBox, this.list, footer);
    root.append(this.launcher, this.panel);

    window.addEventListener(clientsChangedEvent, this.onClientsChanged);
    document.addEventListener("keydown", this.onKeydown);
    this.onClientsChanged();
  }

  disconnectedCallback(): void {
    window.removeEventListener(clientsChangedEvent, this.onClientsChanged);
    document.removeEventListener("keydown", this.onKeydown);
    this.unsubscribe?.();
  }

  private onKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.open) this.setOpen(false);
  };

  private onClientsChanged = (): void => {
    if (this.selected >= getClients().length) this.selected = 0;
    this.render();
  };

  private current(): DevtoolsEntry | undefined {
    return getClients()[this.selected];
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.panel.hidden = !open;
    this.launcher.setAttribute("aria-expanded", String(open));
    if (open) this.searchInput.focus();
    else this.launcher.focus();
  }

  private moveLauncher(): void {
    const next = corners[(corners.indexOf(readCorner()) + 1) % corners.length]!;
    this.setAttribute("data-corner", next);
    try {
      window.localStorage.setItem(storageKeys.corner, next);
    } catch {
      // The corner is only a preference.
    }
  }

  private addFlag(): void {
    const name = this.addInput.value.trim();
    if (!name) return;
    this.current()?.client.overrides.set(name, true);
    this.addInput.value = "";
  }

  private render(): void {
    const entry = this.current();
    if (entry !== this.subscribedTo) {
      this.unsubscribe?.();
      this.subscribedTo = entry;
      this.unsubscribe = entry?.client.subscribe(() => this.render());
      if (entry && entry.info().mode === "client") void this.fetchReasons(entry);
    }

    const clients = getClients();
    this.clientSelect.hidden = clients.length < 2;
    if (this.clientSelect.options.length !== clients.length) {
      this.clientSelect.replaceChildren(
        ...clients.map((_, index) => {
          const option = create("option", "", `Client ${index + 1}`);
          option.value = String(index);
          return option;
        }),
      );
    }
    this.clientSelect.value = String(this.selected);

    if (entry) {
      const info = entry.info();
      this.summary.textContent = `${info.environmentName ?? "Local"} · ${statusLabels[entry.client.status]}`;
      this.addBox.hidden = info.mode !== "local";
      const count = info.overrideNames.length;
      this.badge.hidden = count === 0;
      this.badge.textContent = String(count);
    } else {
      this.summary.textContent = "No client";
      this.addBox.hidden = true;
      this.badge.hidden = true;
    }
    this.renderList();
  }

  private async fetchReasons(entry: DevtoolsEntry): Promise<void> {
    if (this.reasons.has(entry)) return;
    this.reasons.set(entry, {});
    this.reasons.set(entry, await entry.loadReasons());
    if (entry === this.current()) this.renderList();
  }

  private renderList(): void {
    const entry = this.current();
    const items: HTMLElement[] = [];
    if (entry) {
      const groups = buildRows(entry, this.reasons.get(entry) ?? {}, this.search);
      items.push(...groups.rows.map((row) => this.renderRow(entry, row)));
      if (groups.notOnServer.length > 0) {
        items.push(create("li", "group", "Not on server"));
        items.push(...groups.notOnServer.map((row) => this.renderRow(entry, row)));
      }
    }
    if (items.length === 0) items.push(create("li", "empty", "No flags to show."));

    // Rows are rebuilt on every change, so give focus back to the same control.
    const focused = this.shadowRoot?.activeElement?.getAttribute("aria-label");
    this.list.replaceChildren(...items);
    if (focused) {
      const label = (value: string) => `[aria-label="${CSS.escape(value)}"]`;
      const target =
        this.list.querySelector<HTMLElement>(label(focused)) ??
        this.list.querySelector<HTMLElement>(label(focused.replace(/^Reset /, "")));
      target?.focus();
    }
  }

  private renderRow(entry: DevtoolsEntry, row: DevtoolsRow): HTMLElement {
    const item = create("li", "row");
    const toggle = create("button", "switch");
    toggle.type = "button";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", String(row.value));
    toggle.setAttribute("aria-label", row.name);
    toggle.addEventListener("click", () => entry.client.overrides.set(row.name, !row.value));

    const source = create("span", "source", sourceLabels[row.source]);
    if (row.reason) source.title = row.reason;

    item.append(create("span", "name", row.name), toggle, source);
    if (row.overridden) {
      const reset = button("Reset", () => entry.client.overrides.clear(row.name));
      reset.setAttribute("aria-label", `Reset ${row.name}`);
      item.append(reset);
    }
    return item;
  }
}
