<script lang="ts">
  import { flag, getToggleCtrl, status } from "@toggle-ctrl/svelte";

  const client = getToggleCtrl();
  const isNew = flag("new-checkout");
  const state = status();
</script>

<main>
  <h1>Checkout</h1>
  <p>Status: {$state}</p>
  {#if $isNew}
    <p>New checkout</p>
  {:else}
    <p>Old checkout</p>
  {/if}
  <button onclick={() => client.overrides.set("new-checkout", !$isNew)}>
    Turn new-checkout {$isNew ? "off" : "on"}
  </button>
</main>
