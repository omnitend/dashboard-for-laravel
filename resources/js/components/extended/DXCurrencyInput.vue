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

  More decimal places than `decimals` allows are REFUSED AS TYPED, never
  rounded (#220): a keystroke or paste that would make "5.005" at 2 decimals
  is undone (the text goes back to the last accepted text, "5.00"), nothing
  is emitted, and a polite live message says why ("Use no more than 2
  decimal places."; "Use a whole number." at 0). So the shown text always
  equals the model, and there is never a refused value to block a save on.
  The message clears on the next accepted input and on blur. The caret: a
  number input has no selection API, so the browser puts it at the END of
  the restored text (a digit typed mid-text and refused moves it there).
  Only typing is checked: a programmatic model value is displayed padded.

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
    <!-- One root, always (#220 review): the refusal message goes INSIDE the
         group as its last child, Bootstrap's documented shape for feedback in
         an input group (`has-validation` keeps the last control's corners).
         `has-validation` is bound only while the message is mounted, so a
         field never refused renders exactly the markup it always did. -->
    <DInputGroup
        class="dx-currency-input"
        :class="{ 'has-validation': liveRegionMounted }"
    >
        <template #prepend>
            <span class="input-group-text">{{ currencySymbol }}</span>
        </template>
        <!-- `formatter` and `aria-describedby` come AFTER the attrs: the
             formatter is how a refused input is undone (#220; it runs a
             consumer's own formatter first), and the described-by list is
             the consumer's plus the refusal message while it shows (just the
             consumer's otherwise, so the markup is unchanged). Both are
             computed from `$attrs` in the render, so a key added or removed
             later is seen (`in` on the attrs proxy is not tracked). -->
        <DFormInput
            :model-value="displayValue"
            type="number"
            :step="step ?? defaultStep"
            v-bind="attrsForInput($attrs)"
            :formatter="refuseExtraDecimals"
            :aria-describedby="describedByFor($attrs)"
            @input="handleInput"
            @focus="handleFocus"
            @blur="handleBlur"
        />
        <!-- Trailing affix. Conditional so an input with no unit renders the
             exact same markup as before (one prepend, no trailing cell). -->
        <template v-if="append || $slots.append || liveRegionMounted" #append>
            <!-- @slot Trailing content after the input — arbitrary markup, overriding the `append` prop. -->
            <slot v-if="append || $slots.append" name="append">
                <span class="input-group-text">{{ append }}</span>
            </slot>
            <!-- Why a keystroke was refused (#220): a polite live region, so a
                 screen-reader user hears why the key did nothing. Mounted
                 EMPTY at a refusal and filled a frame later (a live region
                 inserted with its text can go unannounced); unmounted on
                 blur. The last child of the group: theme.scss lays the group
                 out on two rows while it is there (`.dx-currency-input.
                 has-validation`), the message spanning the second. Always
                 `.invalid-feedback` (the theme's feedback look, and the class
                 Bootstrap's and the theme's input-group rules skip), always
                 displayed (`d-block`: a hidden live region announces
                 nothing). -->
            <div
                v-if="liveRegionMounted"
                :id="messageId"
                class="dx-currency-input__message invalid-feedback d-block"
                :class="{ 'dx-currency-input__message--empty': !refusalMessage }"
                aria-live="polite"
            >{{ refusalMessage }}</div>
        </template>
    </DInputGroup>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from "vue";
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
     *  an input with more is undone, with a message (#220). */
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
    /** The native input event, for ACCEPTED input only: a keystroke or
     *  paste refused for its decimal places (#220) is undone and not
     *  re-emitted, so a listener never sees text the field did not take. */
    input: [event: Event];
}>();

const attrs = useAttrs();

// Attrs that must not reach DFormInput as given (#220):
// - `formatter`: ours is bound instead and runs the consumer's first.
// - `lazyFormatter`: bvn would then skip the formatter on input, and the
//   refusal must run on input (a lazy consumer formatter runs eagerly).
// - `ariaDescribedby`: merged with the kebab-case key into one list.
const HELD_BACK_ATTRS = new Set([
    "formatter",
    "lazyFormatter",
    "lazy-formatter",
    "ariaDescribedby",
]);

function attrsForInput(source: Record<string, unknown>): Record<string, unknown> {
    const forwarded: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
        if (!HELD_BACK_ATTRS.has(key)) forwarded[key] = source[key];
    }
    return forwarded;
}

// The consumer's described-by ids, in either spelling (a kebab-case template
// attribute or a camelCase `inputProps`/render-function key), plus the
// refusal message's while it shows.
function describedByFor(source: Record<string, unknown>): string | undefined {
    const consumerIds = (source["aria-describedby"] ?? source.ariaDescribedby) as
        | string
        | undefined;
    if (!refusalMessage.value) return consumerIds;
    return [consumerIds, messageId].filter(Boolean).join(" ");
}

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

// The refusal (#220): why the last input was undone, until the next accepted
// input or blur. The live region holding it mounts at the first refusal.
const refusalMessage = ref("");
const liveRegionMounted = ref(false);
const messageId = useId();
let pendingAnnouncement: number | null = null;

function showRefusal(message: string): void {
    if (liveRegionMounted.value) {
        refusalMessage.value = message;
        return;
    }
    // First refusal: mount the region empty, fill it once it is in the page.
    liveRegionMounted.value = true;
    void nextTick(() => {
        pendingAnnouncement = requestAnimationFrame(() => {
            pendingAnnouncement = null;
            refusalMessage.value = message;
        });
    });
}

function clearRefusal(): void {
    if (pendingAnnouncement !== null) {
        cancelAnimationFrame(pendingAnnouncement);
        pendingAnnouncement = null;
    }
    refusalMessage.value = "";
}

onBeforeUnmount(clearRefusal);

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
        displayValue.value = format(props.modelValue);
    },
    { immediate: true },
);

// Each input event is judged ONCE, by whichever of the two readers sees it
// first: bvn's `formatter` (which, given back the last accepted text, puts
// that text into the input and its own model) or `handleInput` (which emits
// the model). Their order is bvn's listener order, so neither may assume
// the other has run: the first records the verdict here, against the raw
// text it saw, and the second reads it.
const refusedEvents = new WeakMap<Event, boolean>();

function isRefused(raw: string, event: Event | undefined): boolean {
    if (event && refusedEvents.has(event)) return refusedEvents.get(event)!;
    const num = Number(raw);
    const refused =
        raw.trim() !== "" && Number.isFinite(num) && hasTooManyDecimals(raw, num);
    if (event) refusedEvents.set(event, refused);
    return refused;
}

// bvn's formatter hook: runs on input (and change) before bvn updates its
// own model and the element. Returning the last accepted text undoes the
// keystroke or paste in the element itself (bvn writes it back), so text
// and model never diverge.
// A consumer's own `formatter` (through `inputProps`) runs first, and the
// refusal judges its result.
function refuseExtraDecimals(value: string, event: Event): string {
    const consumerFormatter = attrs.formatter;
    const formatted =
        typeof consumerFormatter === "function"
            ? String(consumerFormatter(value, event))
            : value;
    if (event?.type !== "input") return formatted;
    return isRefused(formatted, event) ? displayValue.value : formatted;
}

function handleFocus(): void {
    isFocused.value = true;
}

function handleInput(event: Event): void {
    const element = event.target as HTMLInputElement;
    const raw = element.value;
    if (isRefused(raw, event)) {
        // Undone by the formatter; nothing to emit (#220). The element may
        // still hold the refused text if this ran first: put it back here
        // too, so the order of the two listeners cannot matter.
        if (element.value !== displayValue.value) element.value = displayValue.value;
        showRefusal(decimalsMessage(safeDecimals.value));
        return;
    }
    clearRefusal();
    emit("input", event);
    displayValue.value = raw;
    if (raw.trim() === "") {
        emit("update:modelValue", null);
        return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
        emit("update:modelValue", null);
        return;
    }
    emit("update:modelValue", props.minorUnits ? toMinorUnits(num) : num);
}

// Major units -> integer minor units, decimal-safely. Typed input reaching
// here has at most `decimals` places (more are refused, #220), so the product
// is a whole number up to float error: 19.99 * 100 is 1998.9999…, 1.15 * 100
// is 114.99999…. The product is snapped back to its decimal value with 15
// significant digits (what a double holds exactly; 12 cut 12345678901.23 to
// 1234567890120) and rounded to the integer it stands for. Halves round AWAY
// FROM ZERO, the accounting convention, which only matters for a value with
// more places than `decimals`, which typing can no longer produce.
function toMinorUnits(major: number): number {
    const scaled = Number((major * scale.value).toPrecision(15));
    const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled));
    return rounded === 0 ? 0 : rounded; // normalise -0
}

// Consumer @blur/@focus listeners arrive through `$attrs` and are merged onto
// the inner input by Vue alongside these internal handlers, so no re-emit is
// needed (re-emitting would double-fire them). @input is the exception: it is
// a declared emit, re-emitted by handleInput for accepted input only (#220).
function handleBlur(): void {
    isFocused.value = false;
    clearRefusal();
    // Back to the group's one-row markup until the next refusal.
    liveRegionMounted.value = false;
    displayValue.value = format(props.modelValue);
}
</script>
