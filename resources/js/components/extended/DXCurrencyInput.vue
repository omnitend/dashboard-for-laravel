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

  `plaintext` shows the amount as one line of text, "£12.50" (or "£12.50
  per kg" with `append`), with no input at all (#260).

  DXField's `currency` field type renders this leaf; it exists standalone so a
  money input outside a form (an inline table correction, a quick filter)
  doesn't re-inline the `£`-prefix + toFixed + parse foot-guns. On a DXField,
  set the field's own `append` (`append: 'per case'`, or a function of the
  model); `inputProps: { append }` still binds to this prop and wins over it,
  as `inputProps` always does.
-->
<template>
    <!-- `plaintext` (#260): the amount as one line of static text, "£12.50"
         or "£12.50 per kg", through the same element every plaintext value
         with a unit uses (DXFieldAffixGroup's). Nothing to edit, so none of
         the input machinery below takes part: no input, no listeners, no
         live region. Tabular figures from `.dx-tabular`, as the input's
         amount has them. Only the consumer's class, style, id and data-*
         attributes reach it; the rest are a control's. -->
    <DXFieldAffixGroup
        v-if="plaintext"
        plaintext
        class="dx-currency-input dx-currency-input--plaintext dx-tabular"
        :value="plaintextAmount"
        :append="append"
        v-bind="attrsForText($attrs)"
    >
        <template v-if="$slots.append" #append>
            <!-- @slot Trailing content after the input — arbitrary markup, overriding the `append` prop. -->
            <slot name="append" />
        </template>
    </DXFieldAffixGroup>
    <!-- `.dx-currency-input` (theme.scss) keeps the amount usable in a narrow
         container: a minimum width, and a long affix wraps instead. -->
    <!-- One root, always (#220 review): the refusal message goes INSIDE the
         group as its last child, Bootstrap's documented shape for feedback in
         an input group (`has-validation` keeps the last control's corners).
         `has-validation` is bound only while the message is mounted, so a
         field never refused renders exactly the markup it always did. -->
    <DInputGroup
        v-else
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
             come from. AFTER the attrs: `aria-describedby` (the consumer's
             ids plus the refusal message's while it shows), and inert
             `formatter`/`lazy-formatter`/`debounce`. Inert, not just left
             out: a value left out is filled from a BApp `defaults` entry
             (bvn's useDefaults), and a debounce would show the typed text
             from bvn's pending buffer, a formatter would write the element.
             Attrs are filtered in the render, so a key added later is seen. -->
        <DFormInput
            :model-value="displayValue"
            type="number"
            :step="step ?? defaultStep"
            v-bind="attrsForInput($attrs)"
            :aria-describedby="describedByFor($attrs)"
            :formatter="keepAsTyped"
            :lazy-formatter="false"
            :debounce="0"
            @update:model-value="ignoreBvnModelUpdate"
            @input="handleInput"
            @focus="handleFocus"
            @blur="handleBlur"
        />
        <!-- Trailing affix. Conditional so an input with no unit renders the
             exact same markup as before (one prepend, no trailing cell). -->
        <template v-if="append || $slots.append || liveRegionMounted" #append>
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
import DXFieldAffixGroup from "./DXFieldAffixGroup.vue";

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
    /** Show the amount as one line of static text ("£12.50", "£12.50 per
     *  kg") instead of an input: the value as the input shows it when
     *  blurred. An empty value shows nothing. */
    plaintext?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
    modelValue: null,
    currencySymbol: "£",
    decimals: 2,
    minorUnits: false,
    step: undefined,
    append: undefined,
    plaintext: false,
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

// The plaintext amount (#260): the blurred input's text with the symbol
// before it, "£12.50"; a minus sign goes before the symbol ("-£5.00"). A
// symbol ending in a letter or digit ("CHF") is spaced from the amount, as a
// word unit is; "" for an empty value, so the text shows nothing.
const plaintextAmount = computed(() => {
    const amount = format(props.modelValue);
    if (amount === "") return "";
    const negative = amount.startsWith("-");
    const digits = negative ? amount.slice(1) : amount;
    const symbol = props.currencySymbol ?? "";
    const separator = /[\p{L}\p{N}]$/u.test(symbol) ? " " : "";
    return `${negative ? "-" : ""}${symbol}${separator}${digits}`;
});

// What reaches the plaintext text from the attrs: presentation and hooks,
// never a control's attributes (`readonly`, `step`, `state`, listeners…).
function attrsForText(source: Record<string, unknown>): Record<string, unknown> {
    const forwarded: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
        if (key === "class" || key === "style" || key === "id" || key.startsWith("data-")) {
            forwarded[key] = source[key];
        }
    }
    return forwarded;
}

// The shown text tracks a local ref so typing is never reformatted mid-edit
// (reactive reformatting would round "3." to "3.00" under the user's cursor).
// It resyncs from the model on blur, and on any model change that is not the
// echo of this field's own last emit, focused or not; a change of `decimals`
// or `minorUnits` always resyncs (#69, #220). It is the ONE owner of the
// input's text (#273: BFormInput is controlled and shows only this); "" while
// a number input holds text it cannot parse yet, matching its `value`.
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

/**
 * Significant places after the point: trailing zeros round nothing ("5.000").
 * Arithmetic on positions, never a string the size of the exponent
 * ("1e-999999999" would throw).
 */
function decimalPlaces(text: DecimalText): number {
    const significant = text.digits.replace(/0+$/, "");
    if (significant === "") return 0;
    return Math.max(0, significant.length - text.pointIndex);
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

// Into or out of `plaintext` (a field's `plaintext` can be a function of the
// model): the input is unmounted or mounted fresh, so it starts from a clean
// state. Not every browser sends a blur to an input removed while focused
// (Chrome does), so its text ("5.5") is resynced here to the padded
// model ("5.50") and the focus flag dropped, as a blur would;
// the live region went with the group, so a new group renders the
// never-refused markup.
watch(
    () => props.plaintext,
    () => {
        isFocused.value = false;
        clearRefusal();
        liveRegionMounted.value = false;
        resyncFromModel();
    },
);

function resyncFromModel(): void {
    displayValue.value = format(props.modelValue);
    lastAcceptedText = displayValue.value;
    lastEmitted = undefined;
}

// bvn's own model update: the input is controlled, so nothing to do. This
// listener has to exist (with the prop, it is what makes useModel controlled).
function ignoreBvnModelUpdate(): void {}

// bvn's formatter: the text as typed. Bound so a BApp default cannot supply
// one; the consumer's runs in `handleInput` instead.
function keepAsTyped(value: string): string {
    return value;
}

// HTML's "valid floating-point number": the only text a number input's
// `value` can hold (anything else reads back as "").
const VALID_NUMBER_TEXT = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;

// A consumer's own `formatter` (through `inputProps`), applied to every input
// (input events only, #273) before the refusal judges the result. Output a
// number input cannot hold (" 5 ", "5.") would blank the field while a number
// was stored, so it is ignored and the text as typed is used.
function consumerFormatted(raw: string, event: Event): string {
    const consumerFormatter = attrs.formatter;
    if (typeof consumerFormatter !== "function") return raw;
    const formatted = String(consumerFormatter(raw, event));
    return formatted === "" || VALID_NUMBER_TEXT.test(formatted) ? formatted : raw;
}

// Put `text` into the element: a refusal leaves `displayValue` as it was, so
// no render writes the restored text for us.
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
        // for a later refusal; `displayValue` matches the element's "".
        displayValue.value = "";
        return;
    }
    const raw = consumerFormatted(typed, event);
    const text = parseDecimalText(raw);
    if (text !== null && decimalPlaces(text) > safeDecimals.value) {
        refuse(element, decimalsMessage(safeDecimals.value));
        return;
    }
    const model = text === null ? null : modelFor(raw, text);
    if (model !== null && !Number.isFinite(model)) {
        // Past what a number holds ("1e400", or "1e307" in minor units).
        refuse(element, "Use a smaller amount.");
        return;
    }
    clearRefusal();
    // The element holds the accepted (formatted) text before anyone hears
    // the input event.
    displayValue.value = raw;
    lastAcceptedText = raw;
    writeElement(element, raw);
    emit("input", event);
    emitModel(model);
}

// Undo the keystroke or paste: the last accepted text goes back into the
// element, nothing is emitted (#220), and the message says why.
function refuse(element: HTMLInputElement, message: string): void {
    displayValue.value = lastAcceptedText;
    writeElement(element, lastAcceptedText);
    showRefusal(message);
}

function modelFor(raw: string, text: DecimalText): number {
    return props.minorUnits ? toMinorUnits(text) : Number(raw);
}

// Major units -> integer minor units, from the TEXT's digits (#273): the
// decimal point moves `decimals` places right, so "12345678901234.56" is
// exactly 1234567890123456, where float multiplication lost the last digit.
// Typed input has at most `decimals` places (more are refused, #220), so the
// result is whole. Past Number.MAX_SAFE_INTEGER no number is exact; the
// nearest one is returned, and past what a number holds, Infinity (refused
// by the caller). Never builds a string longer than about 400 characters,
// whatever the exponent.
function toMinorUnits(text: DecimalText): number {
    const leadingZeros = /^0*/.exec(text.digits)![0].length;
    const core = text.digits.slice(leadingZeros);
    if (core === "") return 0;
    // Where the point falls in `core` once moved `decimals` places right.
    const pointInCore = text.pointIndex + safeDecimals.value - leadingZeros;
    if (pointInCore <= 0) return 0; // only zeros before the point
    const trailingZeros = pointInCore - core.length;
    if (trailingZeros > 400) return text.negative ? -Infinity : Infinity;
    const integerText =
        trailingZeros >= 0 ? core + "0".repeat(trailingZeros) : core.slice(0, pointInCore);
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
