import curlScript from "../../../../../examples/curl/flags.sh?raw";
import programCode from "../../../../../examples/dotnet/ToggleCtrl.Example/Program.cs?raw";
import clientCode from "../../../../../examples/dotnet/ToggleCtrl.Example/ToggleCtrlClient.cs?raw";
import optionsCode from "../../../../../examples/dotnet/ToggleCtrl.Example/ToggleCtrlOptions.cs?raw";
import userCode from "../../../../../examples/dotnet/ToggleCtrl.Example/ToggleCtrlUser.cs?raw";
import nodeCode from "../../../../../examples/node/toggle-ctrl.mjs?raw";
import pythonCode from "../../../../../examples/python/toggle_ctrl.py?raw";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs.js";
import { DocsCodeBlock } from "./docs-code-block.js";

const secretCommands = `dotnet user-secrets init
dotnet user-secrets set "ToggleCtrl:BaseAddress" "https://your-toggle-ctrl-host"
dotnet user-secrets set "ToggleCtrl:ServerKey" "<your server key>"`;

const nodeUsage = `import { isEnabled } from "./toggle-ctrl.mjs";
const enabled = await isEnabled("new-checkout", { key: "user-123" }, false);`;

const pythonUsage = `from toggle_ctrl import is_enabled

enabled = is_enabled("new-checkout", {"key": "user-123"}, False)`;

export function DocsGuidesPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Guides</h1>
        <p className="text-muted-foreground">
          Each guide uses a server key, caches answers for 60 seconds, waits at most 2 seconds, and
          returns your default value when anything goes wrong. The examples on this page are run
          against the API in every test run, so they stay correct.
        </p>
      </div>

      <Tabs defaultValue="curl">
        <TabsList>
          <TabsTrigger value="curl">curl</TabsTrigger>
          <TabsTrigger value="csharp">C# .NET</TabsTrigger>
          <TabsTrigger value="node">Node.js</TabsTrigger>
          <TabsTrigger value="python">Python</TabsTrigger>
        </TabsList>

        <TabsContent value="curl" className="flex flex-col gap-4">
          <p>
            Set <code>TOGGLE_CTRL_URL</code> to your host and <code>TOGGLE_CTRL_SERVER_KEY</code> to
            a server key, then run the script. It calls every endpoint, including the{" "}
            <code>304</code> answer for unchanged rules.
          </p>
          <DocsCodeBlock label="curl script" code={curlScript} />
        </TabsContent>

        <TabsContent value="csharp" className="flex flex-col gap-4">
          <p>
            A typed <code>HttpClient</code> registered with <code>AddHttpClient</code> and an{" "}
            <code>IMemoryCache</code>. The base address and the key come from configuration, never
            from source code.
          </p>
          <h3 className="font-semibold">1. Store the settings</h3>
          <DocsCodeBlock label="user secrets commands" code={secretCommands} />
          <p>
            In production use environment variables (<code>ToggleCtrl__ServerKey</code>) or your
            secret store.
          </p>
          <h3 className="font-semibold">2. Add the client</h3>
          <DocsCodeBlock label="ToggleCtrlOptions.cs" code={optionsCode} />
          <DocsCodeBlock label="ToggleCtrlUser.cs" code={userCode} />
          <DocsCodeBlock label="ToggleCtrlClient.cs" code={clientCode} />
          <h3 className="font-semibold">3. Register it and use it in an endpoint</h3>
          <DocsCodeBlock label="Program.cs" code={programCode} />
          <h3 className="font-semibold">Notes</h3>
          <ul className="list-disc pl-6">
            <li>Keep the server key secret and out of logs and source control.</li>
            <li>
              A <code>429</code> answer pauses requests for the seconds in <code>Retry-After</code>.
            </li>
            <li>
              With high traffic, prefer local evaluation: download <code>/rules</code> and port the
              evaluator.
            </li>
          </ul>
        </TabsContent>

        <TabsContent value="node" className="flex flex-col gap-4">
          <p>
            Node.js 18 or newer, with the built-in fetch. No package is needed. Set{" "}
            <code>TOGGLE_CTRL_URL</code> and <code>TOGGLE_CTRL_SERVER_KEY</code> in the environment.
          </p>
          <DocsCodeBlock label="toggle-ctrl.mjs" code={nodeCode} />
          <DocsCodeBlock label="Node.js usage" code={nodeUsage} />
        </TabsContent>

        <TabsContent value="python" className="flex flex-col gap-4">
          <p>
            Python 3.9 or newer, with the standard library only. Set <code>TOGGLE_CTRL_URL</code>{" "}
            and <code>TOGGLE_CTRL_SERVER_KEY</code> in the environment.
          </p>
          <DocsCodeBlock label="toggle_ctrl.py" code={pythonCode} />
          <DocsCodeBlock label="Python usage" code={pythonUsage} />
        </TabsContent>
      </Tabs>
    </>
  );
}
