<script lang="ts">
  import type { ToggleCtrlClient } from "@toggle-ctrl/js";

  import { flag, flags, setToggleCtrl, status } from "../src/index.js";

  let { client }: { client: ToggleCtrlClient } = $props();
  // The client prop is read once on purpose, like a root layout does.
  // svelte-ignore state_referenced_locally
  setToggleCtrl(client);
  const a = flag("a");
  const all = flags();
  const state = status();
</script>

<p>{$a} {$state} {JSON.stringify($all)}</p>
