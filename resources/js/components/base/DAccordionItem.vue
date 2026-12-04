<script setup lang="ts">
import { BAccordionItem } from "bootstrap-vue-next";
import { useSlots } from "vue";

// The template binds `$attrs` onto the root itself; without this Vue would
// also fall them through onto the same root and apply them twice (DButton
// rendered class tokens twice that way). Guarded by
// tests/components/attrs-root-bind-guard.test.ts.
defineOptions({
  inheritAttrs: false,
});

const slots = useSlots();
</script>

<template>
  <BAccordionItem v-bind="$attrs">
    <template v-for="(_, name) in slots" :key="name" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </BAccordionItem>
</template>
