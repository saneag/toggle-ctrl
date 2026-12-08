<script lang="ts">
  import { setToggleCtrl } from "@toggle-ctrl/svelte";

  let { data, children } = $props();
  // The client is created once in +layout.ts, so reading it once here is enough.
  // svelte-ignore state_referenced_locally
  setToggleCtrl(data.client);
</script>

{@render children()}
