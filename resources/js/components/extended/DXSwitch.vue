<!--
  @component
  DXSwitch — a "filled box" toggle switch.

  An opinionated switch built on `DFormCheckbox` (`switch`): a bordered box sized
  like a `.form-control` with the label on the left and the toggle on the right,
  colour-coding its state. By default (`onVariant="success"`) it reads the house
  green-on / red-off style: a light-red box with a muted red-grey toggle when off, a
  soft-green box with a muted green-grey toggle when on. `onVariant="neutral"` (brand primary on / grey off)
  is for semantically-mixed switches that shouldn't imply good/bad (#158). Used
  standalone or, internally, by `DXField`'s `switch` field type so a form switch
  and a lone switch share one look.

  Usage:
  ```vue
  <DXSwitch v-model="isCurrent" label="Product is current" />
  ```

  For a form field, prefer a `DXField`/`DXForm` `type: 'switch'`; reach for
  `DXSwitch` directly when you want the styled toggle outside a form. Pass a
  `label` prop for simple text, or the default slot for richer label content.

  `plain` drops the box (no border, tint or padding): just the label and the
  toggle, still as tall as an input, the toggle in its `onVariant` colours.
-->
<template>
  <div
    class="dx-switch"
    :class="[
      plain ? 'dx-switch--plain' : `dx-switch--${onVariant}`,
      { 'dx-switch--on': isOn, 'dx-switch--sm': size === 'sm' },
    ]"
  >
    <!-- For the neutral variant, tag the inner `.form-switch` with
         `switch-neutral` so the global theme restores grey-off / primary-on for
         the toggle itself (the box styling below handles the wrapper). -->
    <DFormCheckbox
      v-model="model"
      switch
      :class="onVariant === 'neutral' ? 'switch-neutral' : undefined"
      v-bind="$attrs"
    >
      <!--
        @slot Label content shown beside the toggle. Falls back to the contextual
        text / `label` prop. Scoped with the current on-state so a caller can vary
        rich content by state; DXField passes a richer label element here.
        @binding {boolean} on Whether the switch is currently on.
      -->
      <slot :on="isOn"><span>{{ displayText }}</span></slot>
    </DFormCheckbox>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import DFormCheckbox from "../base/DFormCheckbox.vue";

interface Props {
  /** Whether the switch is on. */
  modelValue?: boolean;
  /** Static text beside the toggle; the fallback when no contextual text applies. */
  label?: string;
  /** Text shown when on — overrides `label` in the on state (e.g. "Product is current"). */
  textWhenTrue?: string;
  /** Text shown when off — overrides `label` in the off state (e.g. "Product is not current"). */
  textWhenFalse?: string;
  /**
   * On-state colour. `"success"` (default) reads the house green-on / red-off
   * style — an active/enabled/good switch ("Product is current", "Stock is
   * tracked", "Visible"). `"neutral"` is for semantically-mixed switches
   * ("contains alcohol", an allergen toggle, "hidden on web shop") that
   * shouldn't imply good/bad — it uses the brand primary on / grey off (#158).
   */
  onVariant?: "success" | "neutral";
  /**
   * `"sm"` renders a compact rounded pill (a few px shorter than the default, which
   * matches the input height) for dense rows that repeat the switch per item (a
   * per-line visibility toggle in a modal). Omit for the standard size, which
   * lines the switch up with the `.form-control`
   * height so a switch lines up with inputs beside it.
   */
  size?: "sm";
  /**
   * Drop the filled box: no border, no background tint, no box padding, just
   * the label (in the normal label colour) and the toggle, still as tall as an
   * input so it lines up in a form row. The toggle keeps its `onVariant`
   * colours: a lime/magenta track for `"success"`, primary/grey for
   * `"neutral"`. For a form where a row of tinted boxes is too loud. The
   * filled box stays the default.
   * @default false
   */
  plain?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  onVariant: "success",
  plain: false,
});

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const isOn = computed(() => props.modelValue);

// A switch (unlike a checkbox) can say what each state *means*: prefer the
// state-specific text, falling back to the static `label`. Ignored when the
// default slot supplies its own content.
const displayText = computed(() => {
  const contextual = isOn.value ? props.textWhenTrue : props.textWhenFalse;
  return contextual ?? props.label ?? "";
});

// Proxy the v-model so the underlying bvn checkbox's update re-emits as this
// component's `update:modelValue`. Expects a real boolean — callers that hold a
// truthy non-boolean (e.g. a Laravel-serialised `1`) should normalise first;
// DXField does this before binding.
const model = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

defineOptions({
  inheritAttrs: false,
});
</script>

<style scoped>
/* A compact "filled box" toggle, sized to its content — it doesn't stretch to
   fill the form row — but matching standard input height so it lines up with
   sibling text/select fields. Colour-codes its state: a neutral box when off, a
   filled primary box when on. The label sits on the left and the toggle on the
   right. Renders the underlying `.form-check` (from the switch checkbox) as the
   box. `justify-content: space-between` on a full-width box used to leave a wide
   unclickable gap between the label and the toggle (only the tiny toggle itself
   was a real click target); shrinking the box to fit its content removes that
   dead zone entirely. Uses block-level `flex` (not `inline-flex`) so the box
   stays shrink-to-fit yet still takes its own line: an inline-level box let a
   following `<small class="form-text">` hint flow inline beside it instead of
   dropping below the control like every other field type (#79).

   Scoped `:deep()` anchored on the plain `.dx-switch` root, so the scope-id
   reliably reaches the bvn-rendered `.form-check` (see the scoped-deep-styles
   guard test and CLAUDE.md). */
.dx-switch :deep(.form-check) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: fit-content;
  max-width: 100%; /* wrap/ellipsize rather than overflow a narrow field */
  min-height: var(--dx-input-height, calc(1.5em + 0.75rem + 2px)); /* match .form-control height */
  margin: 0;
  /* Override Bootstrap `.form-switch`'s 2.5em left padding for the floated input. */
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--bs-border-color);
  border-radius: var(--bs-border-radius);
  background-color: var(--bs-body-bg);
  transition: background-color 0.15s ease-in-out, border-color 0.15s ease-in-out;
}

/* Compact size (#… size="sm"): a shorter box for dense rows that repeat the
   switch per item. `min-height: auto` drops the input-height floor so the box
   shrinks to its padded content, a few px under the input-height default;
   the smaller font pulls the
   label in to match. The fixed-rem toggle itself is unchanged — only the box
   chrome tightens. */
.dx-switch--sm :deep(.form-check) {
  font-size: 0.875rem;
  border-radius: var(--bs-border-radius-pill, 50rem);
  min-height: auto;
  padding: 0.25rem 0.625rem;
}

/* Plain (#244): no box. Same height floor and gap, so it still lines up with
   an input beside it; the label takes the normal label colour. The root carries
   no `dx-switch--success`/`--neutral` class when plain, so none of the box or
   muted-pill rules below apply and the toggle is the theme's own `.form-switch`
   (lime on / light magenta off, or primary/grey with `.switch-neutral`).
   After the `--sm` rule so a plain compact switch drops the padding too. */
.dx-switch--plain :deep(.form-check) {
  padding: 0;
  border: 0;
  border-radius: 0;
  background-color: transparent;
}

/* Label on the left, toggle on the right (DOM order is input then label). */
.dx-switch :deep(.form-check-label) {
  order: 1;
  margin: 0;
  color: var(--bs-secondary-color);
  cursor: pointer;
  transition: color 0.15s ease-in-out;
}

.dx-switch--plain :deep(.form-check-label) {
  color: var(--bs-body-color);
}

.dx-switch :deep(.form-check-input) {
  order: 2;
  flex-shrink: 0;
  /* Override `.form-switch`'s negative left margin now that we're flex-laid-out. */
  margin: 0;
  cursor: pointer;
}

/* Filled box (#158): the WHOLE control carries the colour and the pill uses a
   muted state tint — the box IS the state, so it reads strongest at a
   glance (the house style). `success` (default) is green ON / light-red OFF;
   `neutral` keeps a brand primary panel for mixed-semantics switches. Pair with
   `textWhenTrue`/`textWhenFalse` so the LABEL also names each state. */
.dx-switch--success {
  --dx-switch-pill: var(--dx-switch-off-pill);
}

.dx-switch--success :deep(.form-check) {
  background-color: var(--dx-switch-off-bg);
  border-color: var(--dx-switch-off-line);
}

.dx-switch--success :deep(.form-check-label) {
  color: var(--dx-switch-off-ink);
}

.dx-switch--success.dx-switch--on :deep(.form-check) {
  background-color: var(--dx-switch-on-bg);
  border-color: var(--dx-switch-on-line);
}

.dx-switch--success.dx-switch--on :deep(.form-check-label) {
  color: var(--dx-switch-on-ink);
}

.dx-switch--success.dx-switch--on {
  --dx-switch-pill: var(--dx-switch-on-pill);
}

/* Muted pill with a white sliding thumb: green-grey ON, red-grey OFF.
   The stronger box colour and position continue to communicate the state. Explicit `:checked`/`:focus` selectors so they out-specify the global
   `.form-switch .form-check-input:checked` rule. */
.dx-switch--success :deep(.form-check-input),
.dx-switch--success :deep(.form-check-input:checked),
.dx-switch--success :deep(.form-check-input:focus) {
  background-color: var(--dx-switch-pill);
  border-color: var(--dx-switch-pill);
  --bs-form-switch-bg: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='-4 -4 8 8'%3e%3ccircle r='3' fill='%23fff'/%3e%3c/svg%3e");
}

.dx-switch--success :deep(.form-check-input:focus) {
  box-shadow: 0 0 0 0.2rem rgba(0, 0, 0, 0.12);
}

/* neutral variant (mixed-semantics): brand primary panel when on; the toggle is
   handled by `.switch-neutral` on the inner form-switch (primary-on / grey-off). */
.dx-switch--neutral.dx-switch--on :deep(.form-check) {
  background-color: var(--bs-primary-bg-subtle);
  border-color: var(--bs-primary);
}

.dx-switch--neutral.dx-switch--on :deep(.form-check-label) {
  color: var(--bs-primary-text-emphasis);
}
</style>
