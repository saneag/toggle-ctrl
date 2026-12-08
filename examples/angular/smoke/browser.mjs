import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const root = join(import.meta.dirname, "..", "dist", "browser");

execFileSync("pnpm", ["exec", "ng", "build"], { stdio: "inherit" });

const server = createServer(async (request, response) => {
  const path = request.url === "/" ? "/index.html" : request.url.split("?")[0];
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { "content-type": types[extname(path)] ?? "text/plain" });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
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
