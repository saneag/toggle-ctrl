import { execFile, execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

// The API runs in this process, so the examples must not block the event loop.
const run = promisify(execFile);
const examples = fileURLToPath(new URL("../../../examples", import.meta.url));

function hasCommand(command: string): boolean {
  try {
    execFileSync(command, ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe("Backend examples", () => {
  let context: TestContext;
  let owner: TestClient;
  let env: NodeJS.ProcessEnv;

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Examples", email: uniqueEmail("owner") });
    const organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    const productionId = environments.find((item) => item.name === "Production")!.id;
    await api(owner, "post", `/organizations/${organizationId}/feature-toggles`)
      .send({ name: "new-checkout", enabledIn: [productionId] })
      .expect(201);
    const keysPath = `/organizations/${organizationId}/environments/${productionId}/keys`;
    const serverKey = (await api(owner, "post", keysPath).send({ type: "SERVER" }).expect(201)).body
      .key;

    await context.app.listen(0);
    const { port } = context.app.getHttpServer().address() as AddressInfo;
    const url = `http://127.0.0.1:${port}`;
    env = {
      ...process.env,
      TOGGLE_CTRL_URL: url,
      TOGGLE_CTRL_SERVER_KEY: serverKey,
      ToggleCtrl__BaseAddress: url,
      ToggleCtrl__ServerKey: serverKey,
    };
  });
  afterAll(() => context.app.close());

  it("runs the curl example", async () => {
    await run("bash", [`${examples}/curl/flags.sh`], { env });
  });

  it("runs the Node example", async () => {
    const script = `
      import { isEnabled } from "${examples}/node/toggle-ctrl.mjs";
      const user = { key: "user-123" };
      if (!(await isEnabled("new-checkout", user, false))) throw new Error("expected enabled");
      if (await isEnabled("unknown-flag", user, false)) throw new Error("expected the default");
    `;
    await run("node", ["--input-type=module", "-e", script], { env });
  });

  it.skipIf(!hasCommand("python3"))("runs the Python example", async () => {
    const script = `
import sys
sys.path.insert(0, "${examples}/python")
from toggle_ctrl import is_enabled
user = {"key": "user-123"}
assert is_enabled("new-checkout", user, False)
assert not is_enabled("unknown-flag", user, False)
`;
    await run("python3", ["-c", script], { env });
  });

  it.skipIf(!hasCommand("dotnet"))(
    "runs the C# example",
    async () => {
      await run("dotnet", ["test", `${examples}/dotnet/ToggleCtrl.Example.Tests`], { env });
    },
    300_000,
  );
});
