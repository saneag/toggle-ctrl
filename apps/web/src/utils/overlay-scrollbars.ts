const hideDelayMs = 900;
const hideTimers = new WeakMap<Element, number>();

export function scrollbarToneForRgb(red: number, green: number, blue: number): "light" | "dark" {
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance < 0.5 ? "light" : "dark";
}

let canvasContext: CanvasRenderingContext2D | null | undefined;

function readRgb(color: string): [number, number, number, number] | null {
  canvasContext ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvasContext) return null;
  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = "#000";
  canvasContext.fillStyle = color;
  canvasContext.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = canvasContext.getImageData(0, 0, 1, 1).data;
  return [red!, green!, blue!, alpha!];
}

function backgroundToneBehind(element: Element): "light" | "dark" {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const rgba = readRgb(getComputedStyle(node).backgroundColor);
    if (rgba && rgba[3] > 128) return scrollbarToneForRgb(rgba[0], rgba[1], rgba[2]);
  }
  return "dark";
}

function showScrollbar(element: Element) {
  element.setAttribute("data-scroll-tone", backgroundToneBehind(element));
  element.setAttribute("data-scrolling", "");
  window.clearTimeout(hideTimers.get(element));
  hideTimers.set(
    element,
    window.setTimeout(() => element.removeAttribute("data-scrolling"), hideDelayMs),
  );
}

// Scrollbars stay hidden until something scrolls, then use a color that contrasts with its background.
export function setupOverlayScrollbars() {
  document.addEventListener(
    "scroll",
    (event) => {
      const target = event.target;
      showScrollbar(target instanceof Element ? target : document.documentElement);
    },
    { capture: true, passive: true },
  );
}
