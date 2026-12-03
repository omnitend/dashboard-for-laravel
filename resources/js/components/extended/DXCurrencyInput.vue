<!--
  DXCurrencyInput — the money input leaf (#152).

  A currency-symbol-prefixed numeric input with the display/model split from
  #69: the MODEL is always a plain number (or null), while the displayed text
  is padded to the minor-unit precision on blur/seed (`3.8` -> `3.80`) and
  never reformatted mid-edit. Clearing the input emits `null` — never `NaN`,
  never `""` — so "no value" is one predictable shape (#152).

  `minorUnits` (#116) edits an integer-minor-unit model (pence) as major units
  (pounds): display = model / 10^decimals, emit = the typed digits with the
  point moved `decimals` places (#273: from the text, not by float
  multiplication; a whole number, since more places are refused).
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
  The message clears on the next accepted input, the next focus of the
  field and an outside model change, not on blur (removing it there would
  move what is below between mousedown and mouseup and lose the click). An
  outside model change, or a new `decimals`/`minorUnits`, replaces the text
  even while focused; the field's own echo does not. A number input's
  transient "" for unparseable text ("-", "1.5e") is not a clear. The caret: a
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
        <!-- CONTROLLED (#273): `model-value` plus an `update:model-value`
             listener, so Vue's useModel keeps no copy inside BFormInput and
             the input always shows `displayValue`, which only this component
             writes. bvn's own update is ignored; `handleInput` judges every
             input. (Uncontrolled, bvn kept the typed text in its own model
             and a re-render wrote refused text back, which is what the old
             formatter-based undo had to work around.) BFormInput stays, not a
             plain <input>: it registers its id with the surrounding form
             group, which is where the label's `for` and the group's state
             come from. `aria-describedby` comes AFTER the attrs: the
             consumer's ids plus the refusal message's while it shows. Attrs
             are filtered in the render, so a key added later is seen. -->
        <DFormInput
            :model-value="displayValue"
            type="number"
            :step="step ?? defaultStep"
            v-bind="attrsForInput($attrs)"
            :aria-describedby="describedByFor($attrs)"
            @update:model-value="ignoreBvnModelUpdate"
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
                 inserted with its text can go unannounced); then it stays,
                 empty when there is nothing to say (no height). The last
                 child of the group: theme.scss lays the group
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

// Attrs that must not reach DFormInput as given (#220, #273):
// - `formatter`, `lazyFormatter`: the consumer's formatter runs in
//   `handleInput`, on every input, so this component stays the one owner of
//   the text (bvn writing formatted text into the element itself would
//   bypass the refusal).
// - `debounce`, `debounceMaxWait`: bvn would show the typed text from its
//   pending buffer until the debounce flushed, refused text included; the
//   model is emitted on every accepted input anyway.
// - `ariaDescribedby`: merged with the kebab-case key into one list.
const HELD_BACK_ATTRS = new Set([
    "formatter",
    "lazyFormatter",
    "lazy-formatter",
    "debounce",
    "debounceMaxWait",
    "debounce-max-wait",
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
    // "" is not in the type but arrives in practice: DXField seeds an empty
    // field's model with "" (pinned by DXField.test.ts, "empty seed value").
    if (value === null || value === undefined || (value as unknown) === "") return "";
    const num = Number(value);
    if (!Number.isFinite(num)) return "";
    const major = props.minorUnits ? num / scale.value : num;
    return major.toFixed(safeDecimals.value);
}

// The shown text tracks a local ref so typing is never reformatted mid-edit
// (reactive reformatting would round "3." to "3.00" under the user's cursor).
// It resyncs from the model on blur, and on any model change that is not the
// echo of this field's own last emit, focused or not; a change of `decimals`
// or `minorUnits` always resyncs (#69, #220). It mirrors what bvn's
// BFormInput holds, including "" for a transient unparseable state.
const isFocused = ref(false);
const displayValue = ref("");
// The last text the field accepted (or was given from outside): what a
// refused input is put back to. Unlike `displayValue` it never takes the
// transient "" a number input reports for "-" or "1.5e" (#220).
let lastAcceptedText = "";
// The model value this field last emitted, to tell its echo from an outside
// replacement. `undefined` = nothing emitted since the last resync.
let lastEmitted: number | null | undefined;

function emitModel(value: number | null): void {
    lastEmitted = value;
    emit("update:modelValue", value);
}

// The refusal (#220): why the last input was undone. It clears on the next
// accepted input, the next focus of the field, and an outside model change;
// NOT on blur, so content below never moves while a click on it is in
// flight. The live region holding it mounts at the first refusal and then
// stays (empty, it takes no height).
const refusalMessage = ref("");
const liveRegionMounted = ref(false);
const messageId = useId();
// Bumped by every clear and every new refusal: a fill queued for an older
// generation is dropped, so a message cleared before its frame never comes
// back (with an aria-describedby pointing at nothing).
let announcementGeneration = 0;

function showRefusal(message: string): void {
    const generation = ++announcementGeneration;
    if (liveRegionMounted.value) {
        // Same text again (a second refused key in a row): toggle a trailing
        // no-break space so the region's text changes and is re-announced,
        // without the row collapsing for a frame.
        refusalMessage.value =
            refusalMessage.value === message ? `${message}\u00A0` : message;
        return;
    }
    // First refusal: mount the region empty, fill it once it is in the page
    // (a live region inserted with its text can go unannounced).
    liveRegionMounted.value = true;
    void nextTick(() => {
        if (generation !== announcementGeneration) return;
        requestAnimationFrame(() => {
            if (generation !== announcementGeneration) return;
            refusalMessage.value = message;
        });
    });
}

function clearRefusal(): void {
    announcementGeneration++;
    refusalMessage.value = "";
}

onBeforeUnmount(clearRefusal);

function decimalsMessage(places: number): string {
    if (places === 0) return "Use a whole number.";
    return `Use no more than ${places} decimal ${places === 1 ? "place" : "places"}.`;
}

/**
 * The digits of a number input's text, with its exponent applied to the
 * decimal point (#273): "1.5e-3" is sign +, digits "15", point at -2. Judging
 * places and converting to minor units from these digits, never from a
 * float, keeps 16-digit amounts exact and an exponent from hiding places.
 * `null` for text that is not a decimal number (the input type allows none).
 */
interface DecimalText {
    negative: boolean;
    digits: string;
    /** How many of `digits` come before the decimal point (may be < 0 or > length). */
    pointIndex: number;
}

function parseDecimalText(raw: string): DecimalText | null {
    const match = /^\s*([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?\s*$/.exec(raw);
    if (!match) return null;
    const integerDigits = match[2] ?? "";
    const fractionDigits = match[3] ?? "";
    if (integerDigits === "" && fractionDigits === "") return null;
    return {
        negative: match[1] === "-",
        digits: integerDigits + fractionDigits,
        pointIndex: integerDigits.length + Number(match[4] ?? 0),
    };
}

/** Significant places after the point: trailing zeros round nothing ("5.000"). */
function decimalPlaces(text: DecimalText): number {
    const afterPoint =
        text.pointIndex >= 0
            ? text.digits.slice(text.pointIndex)
            : "0".repeat(-text.pointIndex) + text.digits;
    return afterPoint.replace(/0+$/, "").length;
}

// Whether `raw` (the input's text) has more decimal places than allowed.
function hasTooManyDecimals(raw: string): boolean {
    const text = parseDecimalText(raw);
    return text !== null && decimalPlaces(text) > safeDecimals.value;
}

watch(
    () => [props.modelValue, props.decimals, props.minorUnits] as const,
    (current, previous) => {
        const scaleChanged =
            previous !== undefined &&
            (current[1] !== previous[1] || current[2] !== previous[2]);
        // The echo of this field's own emit while the user types: leave their
        // text alone ("5.5" must not become "5.50" under the cursor).
        if (isFocused.value && !scaleChanged && Object.is(current[0], lastEmitted)) {
            return;
        }
        resyncFromModel();
        clearRefusal();
    },
    { immediate: true },
);

function resyncFromModel(): void {
    displayValue.value = format(props.modelValue);
    lastAcceptedText = displayValue.value;
    lastEmitted = undefined;
}

// bvn's own model update: the input is controlled, so nothing to do. This
// listener has to exist (with the prop, it is what makes useModel controlled).
function ignoreBvnModelUpdate(): void {}

// A consumer's own `formatter` (through `inputProps`), applied to every input
// before the refusal judges the result.
function consumerFormatted(raw: string, event: Event): string {
    const consumerFormatter = attrs.formatter;
    return typeof consumerFormatter === "function"
        ? String(consumerFormatter(raw, event))
        : raw;
}

// Put `text` into the element (the input is controlled, but a re-render only
// writes the element when `displayValue` changes, and a refusal leaves it
// unchanged).
function writeElement(element: HTMLInputElement, text: string): void {
    if (element.value !== text) element.value = text;
}

function handleFocus(): void {
    isFocused.value = true;
    clearRefusal();
}

function handleInput(event: Event): void {
    const element = event.target as HTMLInputElement;
    const typed = element.value;
    if (typed === "" && element.validity.badInput) {
        // A number input reports "" for text it cannot parse YET ("-",
        // "1.5e"): not a clear. Emit nothing and keep the last accepted text
        // for a later refusal; `displayValue` follows bvn, which took "".
        displayValue.value = "";
        return;
    }
    const raw = consumerFormatted(typed, event);
    if (hasTooManyDecimals(raw)) {
        // Undo the keystroke or paste: the last accepted text goes back into
        // the element, nothing is emitted (#220).
        displayValue.value = lastAcceptedText;
        writeElement(element, lastAcceptedText);
        showRefusal(decimalsMessage(safeDecimals.value));
        return;
    }
    clearRefusal();
    emit("input", event);
    displayValue.value = raw;
    lastAcceptedText = raw;
    writeElement(element, raw);
    const text = parseDecimalText(raw);
    const num = Number(raw);
    if (text === null || !Number.isFinite(num)) {
        emitModel(null);
        return;
    }
    emitModel(props.minorUnits ? toMinorUnits(text) : num);
}

// Major units -> integer minor units, from the TEXT's digits (#273): the
// decimal point moves `decimals` places right, so "12345678901234.56" is
// exactly 1234567890123456, where float multiplication lost the last digit.
// Typed input has at most `decimals` places (more are refused, #220), so the
// result is whole. Past Number.MAX_SAFE_INTEGER no number is exact; the
// nearest one is emitted.
function toMinorUnits(text: DecimalText): number {
    const pointIndex = text.pointIndex + safeDecimals.value;
    const integerText =
        pointIndex <= 0
            ? "0"
            : (text.digits + "0".repeat(Math.max(0, pointIndex - text.digits.length))).slice(
                  0,
                  pointIndex,
              );
    const magnitude = Number(integerText);
    const minor = text.negative ? -magnitude : magnitude;
    return minor === 0 ? 0 : minor; // normalise -0
}

// Consumer @blur/@focus listeners arrive through `$attrs` and are merged onto
// the inner input by Vue alongside these internal handlers, so no re-emit is
// needed (re-emitting would double-fire them). @input is the exception: it is
// a declared emit, re-emitted by handleInput for accepted input only (#220).
function handleBlur(event: FocusEvent): void {
    isFocused.value = false;
    // The refusal message stays: removing its row here would move whatever
    // is below the field between mousedown and mouseup, losing the click
    // that caused this blur.
    resyncFromModel();
    // Unparseable text ("-") left behind reads as "" to Vue, so a resync to
    // "" would not replace it: clear it directly.
    const element = event.target as HTMLInputElement;
    if (element.validity.badInput) element.value = displayValue.value;
}
</script>
