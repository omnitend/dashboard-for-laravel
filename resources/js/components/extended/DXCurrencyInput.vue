<!--
  DXCurrencyInput — the money input leaf (#152).

  A currency-symbol-prefixed numeric input with the display/model split from
  #69: the MODEL is always a plain number (or null), while the displayed text
  is padded to the minor-unit precision on blur/seed (`3.8` -> `3.80`) and
  never reformatted mid-edit. Clearing the input emits `null` — never `NaN`,
  never `""` — so "no value" is one predictable shape (#152).

  `minorUnits` (#116) edits an integer-minor-unit model (pence) as major units
  (pounds): display = model / 10^decimals, emit = input * 10^decimals (a whole
  number, since more places than `decimals` are refused).
  `min`/`max`/`step` and the displayed text are always in MAJOR units — only
  the model is scaled.

  `append` puts a trailing affix after the input — the unit the price is per
  ("Pint", "per case", "each"). Without it a consumer needing a unit beside the
  amount has to hand-roll a `DInputGroup` + bare number input, which puts every
  foot-gun above straight back. A plain string covers most cases; the `#append`
  slot takes arbitrary content (a unit picker, a button) and wins over the prop,
  the same prop-with-slot-fallback shape `DXFieldShell` uses for `hint`.

  More decimal places than `decimals` allows are REFUSED, not rounded (#220):
  typing "5.005" at 2 decimals leaves the model on its last valid value and
  shows the theme's invalid state with "Use no more than 2 decimal places."
  (an `.invalid-feedback` right after the group, tied to the input by
  `aria-describedby`, plus `aria-invalid` and the native custom validity, so a
  `<form>` without `novalidate` such as DXForm's will not submit). The typed
  text is kept, on blur too, until the user fixes or clears it or a new value
  arrives from outside. The message is emitted as `decimals-error` (string,
  then `null` when fixed) and exposed as `decimalsError`. Only typing is
  checked: a programmatic model value is displayed as given, padded.

  DXField's `currency` field type renders this leaf; it exists standalone so a
  money input outside a form (an inline table correction, a quick filter)
  doesn't re-inline the `£`-prefix + toFixed + parse foot-guns. On a DXField,
  set the field's own `append` (`append: 'per case'`, or a function of the
  model); `inputProps: { append }` still binds to this prop and wins over it,
  as `inputProps` always does.
-->
<template>
    <!-- `.dx-currency-input` (theme.scss) keeps the amount usable in a narrow
         container: a minimum width, and a long affix wraps instead. -->
    <DInputGroup class="dx-currency-input">
        <template #prepend>
            <span class="input-group-text">{{ currencySymbol }}</span>
        </template>
        <!-- `state`/`aria-describedby` come AFTER `$attrs` so the refusal
             (#220) can override them; without it they are `$attrs`' own
             values, so the markup is what it was. -->
        <DFormInput
            :model-value="displayValue"
            type="number"
            :step="step ?? defaultStep"
            v-bind="$attrs"
            :state="decimalsError ? false : $attrs.state"
            :aria-describedby="describedBy"
            @input="handleInput"
            @focus="handleFocus"
            @blur="handleBlur"
        />
        <!-- Trailing affix. Conditional so an input with no unit renders the
             exact same markup as before (one prepend, no trailing cell). -->
        <template v-if="append || $slots.append" #append>
            <!-- @slot Trailing content after the input — arbitrary markup, overriding the `append` prop. -->
            <slot name="append">
                <span class="input-group-text">{{ append }}</span>
            </slot>
        </template>
    </DInputGroup>
    <!-- The refusal message (#220). After the group, not inside it: the
         theme keeps every input group on one line (`flex-wrap: nowrap`), so a
         feedback inside would sit beside the amount. `d-block` because it is
         not a sibling of the `.is-invalid` input, as Bootstrap documents for
         feedback outside an input group. -->
    <div
        v-if="decimalsError"
        :id="feedbackId"
        class="invalid-feedback d-block"
    >
        {{ decimalsError }}
    </div>
</template>

<script setup lang="ts">
import { computed, ref, useAttrs, useId, watch } from "vue";
import DInputGroup from "../base/DInputGroup.vue";
import DFormInput from "../base/DFormInput.vue";

defineOptions({ inheritAttrs: false });

interface Props {
    /** The numeric model. In `minorUnits` mode this is the integer minor-unit
     *  amount (e.g. pence); otherwise the major-unit amount. `null` = empty. */
    modelValue?: number | null;
    /** Symbol shown in the prepend (default "£"). */
    currencySymbol?: string;
    /** Minor-unit decimal places the display pads to (default 2; 0 for a
     *  currency with no minor unit, e.g. JPY), and the most a user may type:
     *  more are refused with a message, the model unchanged (#220). */
    decimals?: number;
    /** Model is stored in integer minor units (pence) but edited in major
     *  units (pounds). Scale is 10^decimals. */
    minorUnits?: boolean;
    /** Input step in MAJOR units (default: one minor unit, e.g. 0.01). */
    step?: string | number;
    /** Trailing affix shown after the input — the unit the amount is per
     *  ("Pint", "per case", "each"). Omit for no trailing cell. The `#append`
     *  slot overrides it when the affix needs to be more than a string. */
    append?: string;
}

const props = withDefaults(defineProps<Props>(), {
    modelValue: null,
    currencySymbol: "£",
    decimals: 2,
    minorUnits: false,
    step: undefined,
    append: undefined,
});

const emit = defineEmits<{
    "update:modelValue": [value: number | null];
    /** The refusal message when the typed text has more decimal places than
     *  `decimals` allows (#220); `null` once it is fixed, cleared or replaced.
     *  Fired only when the message changes. */
    "decimals-error": [message: string | null];
}>();

const attrs = useAttrs();

// `decimals` is public input — clamp it to a supported non-negative integer
// so a hostile value can't throw (`10 ** -1` scaling vs `toFixed(101)`
// RangeError) or make display precision and scale disagree.
const safeDecimals = computed(() => {
    const truncated = Math.trunc(props.decimals);
    return Number.isFinite(truncated) ? Math.min(8, Math.max(0, truncated)) : 2;
});
const scale = computed(() => Math.pow(10, safeDecimals.value));
const defaultStep = computed(() => (1 / scale.value).toString());

// Model (possibly minor units) -> the major-unit display string.
function format(value: number | null | undefined): string {
    if (value === null || value === undefined || (value as any) === "") return "";
    const num = Number(value);
    if (!Number.isFinite(num)) return "";
    const major = props.minorUnits ? num / scale.value : num;
    return major.toFixed(safeDecimals.value);
}

// The shown text tracks a local ref so typing is never reformatted mid-edit
// (reactive reformatting would round "3." to "3.00" under the user's cursor);
// it only resyncs from the model while the input isn't focused. See #69.
const isFocused = ref(false);
const displayValue = ref("");

// The refusal (#220): set while the typed text has more decimal places than
// `decimals` allows. The model is NOT written meanwhile, so it keeps its last
// valid value; the text stays as typed so the user can see what to fix.
const decimalsError = ref<string | null>(null);
const feedbackId = useId();
// The native input, for `setCustomValidity`. Captured from the first input
// event: there is nothing to refuse before one.
let inputElement: HTMLInputElement | null = null;

function setDecimalsError(message: string | null): void {
    inputElement?.setCustomValidity(message ?? "");
    if (decimalsError.value === message) return;
    decimalsError.value = message;
    emit("decimals-error", message);
}

const describedBy = computed(() => {
    const consumerIds = attrs["aria-describedby"] as string | undefined;
    if (!decimalsError.value) return consumerIds;
    return [consumerIds, feedbackId].filter(Boolean).join(" ");
});

function decimalsMessage(places: number): string {
    if (places === 0) return "Use a whole number.";
    return `Use no more than ${places} decimal ${places === 1 ? "place" : "places"}.`;
}

// Whether `raw` (the input's text, already known to parse to `num`) has more
// decimal places than allowed. Trailing zeros round nothing, so "5.000" is
// fine at 2 decimals. Plain decimal text is judged by its digits; anything
// else a number input accepts (an exponent, "5e-3") by its value, snapped
// back from float error the same way `toMinorUnits` does.
function hasTooManyDecimals(raw: string, num: number): boolean {
    const plain = /^\s*[+-]?\d*(?:\.(\d*))?\s*$/.exec(raw);
    if (plain) {
        const significant = (plain[1] ?? "").replace(/0+$/, "");
        return significant.length > safeDecimals.value;
    }
    const scaled = Number((num * scale.value).toPrecision(15));
    return !Number.isInteger(scaled);
}

watch(
    () => [props.modelValue, props.decimals, props.minorUnits] as const,
    () => {
        if (isFocused.value) return;
        // A new value from outside (a form reset, a parent's correction)
        // replaces refused text, so the refusal goes with it.
        setDecimalsError(null);
        displayValue.value = format(props.modelValue);
    },
    { immediate: true },
);

function handleFocus(): void {
    isFocused.value = true;
}

function handleInput(event: Event): void {
    inputElement = event.target as HTMLInputElement;
    const raw = inputElement.value;
    displayValue.value = raw;
    if (raw.trim() === "") {
        setDecimalsError(null);
        emit("update:modelValue", null);
        return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
        setDecimalsError(null);
        emit("update:modelValue", null);
        return;
    }
    if (hasTooManyDecimals(raw, num)) {
        // Refuse: no emit, so the model keeps its last valid value (#220).
        setDecimalsError(decimalsMessage(safeDecimals.value));
        return;
    }
    setDecimalsError(null);
    emit("update:modelValue", props.minorUnits ? toMinorUnits(num) : num);
}

// Major units -> integer minor units, decimal-safely. Typed input reaching
// here has at most `decimals` places (more are refused, #220), so the product
// is a whole number up to float error: 19.99 * 100 is 1998.9999…, 1.15 * 100
// is 114.99999…. The product is snapped back to its decimal value
// (toPrecision) and rounded to the integer it stands for. Halves round AWAY
// FROM ZERO, the accounting convention, which only matters for a value with
// more places than `decimals`, which typing can no longer produce.
function toMinorUnits(major: number): number {
    const scaled = Number((major * scale.value).toPrecision(12));
    const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled));
    return rounded === 0 ? 0 : rounded; // normalise -0
}

// Consumer listeners (@blur, @focus, @input) arrive through `$attrs` and are
// merged onto the inner input by Vue alongside these internal handlers, so no
// re-emit is needed (re-emitting would double-fire them).
function handleBlur(): void {
    isFocused.value = false;
    // Refused text stays (and its message with it): reverting it on blur
    // would silently drop what the user typed (#220).
    if (decimalsError.value) return;
    displayValue.value = format(props.modelValue);
}

defineExpose({
    /** The refusal message while the typed text has more decimal places than
     *  `decimals` allows, else `null` (#220). */
    decimalsError,
});
</script>
