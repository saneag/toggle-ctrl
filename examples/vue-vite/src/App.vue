<script setup lang="ts">
import { useFlag, useToggleCtrl, useToggleCtrlStatus } from "@toggle-ctrl/vue";

const client = useToggleCtrl();
const { status } = useToggleCtrlStatus();
const isNew = useFlag("new-checkout");
</script>

<template>
  <main>
    <h1>Checkout</h1>
    <p>Status: {{ status }}</p>
    <p v-if="isNew">New checkout</p>
    <p v-else>Old checkout</p>
    <button @click="client.overrides.set('new-checkout', !isNew)">
      Turn new-checkout {{ isNew ? "off" : "on" }}
    </button>
  </main>
</template>
