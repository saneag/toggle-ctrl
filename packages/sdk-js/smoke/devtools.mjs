import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";

const distUrl = new URL("../dist/", import.meta.url);

function demoPage(options) {
  return (
    '<p id="banner"></p><script type="module">import { createClient } from "/dist/index.js";' +
    `const client = createClient({ defaults: { banner: false }, ${options} });` +
    'const show = () => { document.getElementById("banner").textContent = "Banner " + (client.isEnabled("banner") ? "on" : "off"); };' +
    "client.subscribe(show); show();</script>"
  );
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname.startsWith("/dist/")) {
    try {
      const file = await readFile(new URL(url.pathname.slice("/dist/".length), distUrl));
      response.setHeader("Content-Type", "text/javascript");
      response.end(file);
    } catch {
      response.statusCode = 404;
      response.end();
    }
    return;
  }
  response.setHeader("Content-Type", "text/html");
  response.end(demoPage(url.pathname === "/off" ? "devtools: false" : ""));
}).listen(0);
const { port } = server.address();
const origin = `http://localhost:${port}`;

const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  const requests = [];
  tab.on("request", (request) => requests.push(request.url()));

  await tab.goto(`${origin}/`);
  assert.equal(await tab.locator("toggle-ctrl-devtools").count(), 0, "off by default");
  assert.ok(
    !requests.some((url) => url.includes("/devtools/")),
    "devtools chunk is not downloaded",
  );

  await tab.evaluate(() => localStorage.setItem("toggleCtrlDevtools", "true"));
  await tab.goto(`${origin}/off`);
  await tab.waitForTimeout(300);
  assert.equal(await tab.locator("toggle-ctrl-devtools").count(), 0, "devtools: false wins");

  await tab.goto(`${origin}/`);
  await tab.locator(".launcher").click();
  assert.equal(await tab.locator("#banner").textContent(), "Banner off");
  await tab.locator('button[aria-label="banner"]').click();
  assert.equal(await tab.locator("#banner").textContent(), "Banner on");

  await tab.keyboard.press("Escape");
  assert.equal(await tab.locator(".panel").isHidden(), true);
  assert.ok(
    requests.every((url) => url.startsWith(origin)),
    "no request leaves the demo server",
  );
  console.log("ok");
} finally {
  await browser.close();
  server.close();
}
