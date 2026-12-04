<script setup lang="ts">
import { BDropdownDivider } from "bootstrap-vue-next";

// The template binds `$attrs` onto the root itself; without this Vue would
// also fall them through onto the same root and apply them twice (DButton
// rendered class tokens twice that way). Guarded by
// tests/components/attrs-root-bind-guard.test.ts.
defineOptions({
  inheritAttrs: false,
});
</script>

<template>
  <BDropdownDivider v-bind="$attrs" />
</template>
