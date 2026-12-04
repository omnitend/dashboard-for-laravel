<script setup lang="ts">
import { BAlert } from "bootstrap-vue-next";
import { useSlots } from "vue";

// The template binds `$attrs` onto the root itself; without this Vue would
// also fall them through onto the same root and apply them twice (DButton
// rendered class tokens twice that way). Guarded by
// tests/components/attrs-root-bind-guard.test.ts.
defineOptions({
  inheritAttrs: false,
});

/*
 * bootstrap-vue-next's BAlert defaults `modelValue` to `false`, so a bare static
 * `<DAlert variant="info">…</DAlert>` silently renders NOTHING — a footgun that
 * bit our own docs repeatedly (#144). Default it to `true` (visible) at the
 * wrapper; every call site that already passes `v-model`/`:model-value` is
 * unaffected — only the bare-static case (which was always a bug) changes.
 *
 * Care (see DIVERGENCES.md): declaring `modelValue` as a prop strips it from
 * `$attrs`, so it is re-bound explicitly below. `emits` is left UNDECLARED so an
 * `update:modelValue` listener keeps flowing through `$attrs` to BAlert — that's
 * what lets `v-model` dismissal (and the auto-dismiss countdown) still
 * round-trip. The type stays `boolean | number` (a number is the auto-dismiss
 * duration in ms) — don't narrow it.
 *
 * Not a Tab stop (#226, DIVERGENCES.md): BAlert hard-codes `tabindex="0"` on
 * its root, so every static notice was a stop for the Tab key. `:tabindex="null"`
 * falls through to that root and removes the attribute. It is bound BEFORE
 * `v-bind="$attrs"`, so a consumer's own `tabindex` (e.g. "-1", to focus an
 * error alert from script) comes later in the merge and wins.
 */
const props = withDefaults(defineProps<{ modelValue?: boolean | number }>(), {
  modelValue: true,
});

const slots = useSlots();
</script>

<template>
  <BAlert :model-value="props.modelValue" :tabindex="null" v-bind="$attrs">
    <template v-for="(_, name) in slots" :key="name" #[name]>
      <slot :name="name" />
    </template>
  </BAlert>
</template>
