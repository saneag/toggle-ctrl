import type { DevtoolsEntry, DevtoolsRow } from "../types.js";

export type RowGroups = { rows: DevtoolsRow[]; notOnServer: DevtoolsRow[] };

export function buildRows(
  entry: DevtoolsEntry,
  reasons: Record<string, string>,
  search: string,
): RowGroups {
  const info = entry.info();
  const onServer = new Set(info.serverNames);
  const needle = search.trim().toLowerCase();
  const names = [...new Set([...info.knownNames, ...info.overrideNames])]
    .filter((name) => name.toLowerCase().includes(needle))
    .sort((a, b) => a.localeCompare(b));

  const groups: RowGroups = { rows: [], notOnServer: [] };
  for (const name of names) {
    const details = entry.client.getDetails(name);
    const row: DevtoolsRow = {
      name,
      value: details.value,
      source: details.source,
      overridden: details.source === "override",
    };
    const reason = details.reason?.kind ?? reasons[name];
    if (reason) row.reason = reason;
    const gone = row.overridden && info.serverReady && !onServer.has(name);
    (gone ? groups.notOnServer : groups.rows).push(row);
  }
  return groups;
}
