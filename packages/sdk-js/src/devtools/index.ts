import { ToggleCtrlDevtools, elementName } from "./element.js";

export function mountDevtools(): void {
  if (typeof document === "undefined") return;
  if (!customElements.get(elementName)) customElements.define(elementName, ToggleCtrlDevtools);
  if (!document.querySelector(elementName))
    document.body.append(document.createElement(elementName));
}
