import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";

const page =
  '<script type="module">import { createClient } from "/sdk.js";' +
  "const client = createClient({ defaults: { a: true } }); await client.ready();" +
  "client.overrides.set('b', true);" +
  "window.result = { status: client.status, a: client.isEnabled('a'), b: client.isEnabled('b') };</script>";

// The bundle imports a shared chunk, so the whole dist folder is served.
const server = createServer(async (request, response) => {
  const name = request.url === "/sdk.js" ? "index.js" : request.url.slice(1);
  const isScript = name.endsWith(".js");
  response.setHeader("Content-Type", isScript ? "text/javascript" : "text/html");
  response.end(isScript ? await readFile(new URL(`../dist/${name}`, import.meta.url)) : page);
}).listen(0);
const { port } = server.address();

const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  await tab.goto(`http://localhost:${port}/`);
  await tab.waitForFunction(() => window.result);
  assert.deepEqual(await tab.evaluate(() => window.result), { status: "local", a: true, b: true });
  console.log("ok");
} finally {
  await browser.close();
  server.close();
}
