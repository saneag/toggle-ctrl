const css = `
:host {
  all: initial;
  --bg: #ffffff;
  --fg: #111827;
  --muted: #6b7280;
  --border: #e5e7eb;
  --accent: #2563eb;
  --accent-fg: #ffffff;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 14px;
  color: var(--fg);
}
@media (prefers-color-scheme: dark) {
  :host {
    --bg: #1f2937;
    --fg: #f9fafb;
    --muted: #9ca3af;
    --border: #374151;
    --accent: #60a5fa;
    --accent-fg: #111827;
  }
}
* { box-sizing: border-box; }
.launcher, .panel { position: fixed; z-index: 2147483647; }
:host([data-corner="bottom-right"]) .launcher { bottom: 16px; right: 16px; }
:host([data-corner="bottom-left"]) .launcher { bottom: 16px; left: 16px; }
:host([data-corner="top-right"]) .launcher { top: 16px; right: 16px; }
:host([data-corner="top-left"]) .launcher { top: 16px; left: 16px; }
:host([data-corner="bottom-right"]) .panel { bottom: 64px; right: 16px; }
:host([data-corner="bottom-left"]) .panel { bottom: 64px; left: 16px; }
:host([data-corner="top-right"]) .panel { top: 64px; right: 16px; }
:host([data-corner="top-left"]) .panel { top: 64px; left: 16px; }
.launcher {
  width: 40px; height: 40px; border-radius: 50%; border: 0; cursor: pointer;
  background: var(--accent); color: var(--accent-fg); font-weight: 700;
}
.badge {
  position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px;
  padding: 0 4px; border-radius: 9px; background: #dc2626; color: #fff;
  font-size: 11px; line-height: 18px; text-align: center;
}
.panel {
  width: 360px; max-height: min(560px, calc(100vh - 80px)); display: flex;
  flex-direction: column; background: var(--bg); border: 1px solid var(--border);
  border-radius: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
}
.panel[hidden] { display: none; }
@media (max-width: 479px) {
  .panel { width: auto; left: 0 !important; right: 0 !important; }
}
.header, .footer, .search, .add { padding: 8px 12px; border-bottom: 1px solid var(--border); }
.header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.footer { border-bottom: 0; border-top: 1px solid var(--border); }
.title { font-weight: 700; }
.meta { color: var(--muted); font-size: 12px; flex: 1; }
.add { display: flex; gap: 8px; }
.list { list-style: none; margin: 0; padding: 0; overflow-y: auto; }
.group { padding: 8px 12px 4px; color: var(--muted); font-size: 12px; }
.row { display: flex; gap: 8px; align-items: center; padding: 6px 12px; }
.name { flex: 1; overflow-wrap: anywhere; }
.source { color: var(--muted); font-size: 11px; border: 1px solid var(--border); border-radius: 4px; padding: 0 4px; }
.empty, .note { color: var(--muted); padding: 8px 12px; margin: 0; font-size: 12px; }
input, select, button { font: inherit; color: inherit; }
input, select {
  background: var(--bg); border: 1px solid var(--border); border-radius: 4px; padding: 4px 8px;
}
.search input, .add input { flex: 1; width: 100%; }
button.text {
  background: none; border: 1px solid var(--border); border-radius: 4px; padding: 2px 8px; cursor: pointer;
}
button.switch {
  width: 36px; height: 20px; border-radius: 10px; border: 0; padding: 2px; cursor: pointer;
  background: var(--border); position: relative;
}
button.switch::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px;
  border-radius: 50%; background: #fff; transition: transform 0.1s;
}
button.switch[aria-checked="true"] { background: var(--accent); }
button.switch[aria-checked="true"]::after { transform: translateX(16px); }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
`;

export function applyStyles(root: ShadowRoot): void {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = css;
    root.append(style);
  }
}
