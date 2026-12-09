import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const root = join(import.meta.dirname, "..", "dist", "browser");

execFileSync("pnpm", ["exec", "ng", "build"], { stdio: "inherit" });

const files = new Set(await readdir(root));

const server = createServer(async (request, response) => {
  const name = request.url === "/" ? "index.html" : request.url.slice(1).split("?")[0];
  if (!files.has(name)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "content-type": types[extname(name)] ?? "text/plain" });
  response.end(await readFile(join(root, name)));
});
await new Promise((resolve) => server.listen(0, resolve));
const url = `http://localhost:${server.address().port}`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto(url);
  await page.getByText("Old checkout").waitFor();
  await page.getByRole("button", { name: "Turn new-checkout on" }).click();
  await page.getByText("New checkout").waitFor();
  assert.deepEqual(errors, []);
  console.log("ok");
} finally {
  await browser.close();
  server.close();
}
