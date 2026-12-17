import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createBuilder, preview } from "vite";

const builder = await createBuilder({ logLevel: "warn" });
await builder.buildApp();
const server = await preview({ preview: { port: 0 } });
const url = server.resolvedUrls.local[0];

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
  await server.close();
}
