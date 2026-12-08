import { describe, expect, it } from "vitest";

import { buildRows } from "../src/devtools/rows.js";
import type { DevtoolsEntry, DevtoolsInfo, FlagSource } from "../src/types.js";

function fakeEntry(
  info: DevtoolsInfo,
  details: Record<string, { value: boolean; source: FlagSource }>,
): DevtoolsEntry {
  return {
    info: () => info,
    loadReasons: async () => ({}),
    client: { getDetails: (name: string) => details[name] } as unknown as DevtoolsEntry["client"],
  };
}

const serverDetails = {
  zeta: { value: true, source: "server" as const },
  alpha: { value: false, source: "override" as const },
  gone: { value: true, source: "override" as const },
};

describe("buildRows", () => {
  it("sorts by name and keeps the source", () => {
    const entry = fakeEntry(
      {
        mode: "client",
        overrideNames: ["alpha"],
        knownNames: ["zeta", "alpha"],
        serverNames: [],
        serverReady: false,
      },
      serverDetails,
    );
    const { rows } = buildRows(entry, {}, "");
    expect(rows.map((row) => row.name)).toEqual(["alpha", "zeta"]);
    expect(rows[0]).toMatchObject({ source: "override", overridden: true });
    expect(rows[1]).toMatchObject({ source: "server", overridden: false });
  });

  it("filters by search text ignoring case", () => {
    const entry = fakeEntry(
      {
        mode: "client",
        overrideNames: [],
        knownNames: ["zeta", "alpha"],
        serverNames: [],
        serverReady: false,
      },
      serverDetails,
    );
    expect(buildRows(entry, {}, "ZE").rows.map((row) => row.name)).toEqual(["zeta"]);
  });

  it("attaches reasons", () => {
    const entry = fakeEntry(
      {
        mode: "client",
        overrideNames: [],
        knownNames: ["zeta"],
        serverNames: [],
        serverReady: false,
      },
      serverDetails,
    );
    expect(buildRows(entry, { zeta: "ROLLOUT" }, "").rows[0]?.reason).toBe("ROLLOUT");
  });

  it("groups overrides for flags missing from the service", () => {
    const entry = fakeEntry(
      {
        mode: "client",
        overrideNames: ["gone"],
        knownNames: ["zeta", "gone"],
        serverNames: ["zeta"],
        serverReady: true,
      },
      serverDetails,
    );
    const groups = buildRows(entry, {}, "");
    expect(groups.rows.map((row) => row.name)).toEqual(["zeta"]);
    expect(groups.notOnServer.map((row) => row.name)).toEqual(["gone"]);
  });

  it("keeps every flag in one list in local mode", () => {
    const entry = fakeEntry(
      {
        mode: "local",
        overrideNames: ["gone"],
        knownNames: [],
        serverNames: [],
        serverReady: false,
      },
      serverDetails,
    );
    const groups = buildRows(entry, {}, "");
    expect(groups.rows.map((row) => row.name)).toEqual(["gone"]);
    expect(groups.notOnServer).toEqual([]);
  });
});
