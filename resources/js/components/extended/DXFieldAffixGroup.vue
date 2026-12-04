<!--
  @component (internal — not exported)
  A field's `prepend`/`append` unit text around its input (DXField, and
  DXNumericField's `number` and `percentage`). DXField renders this ONLY when
  the field has an affix, so a field without one keeps its bare input: the
  markup of every other field is unchanged.

  - Editable or `readonly`: a DInputGroup with an `.input-group-text` cell
    before and/or after the input (the default slot). Each cell has an id,
    and the slot's `describedBy` names them (after any id the consumer passed
    through `inputProps`), so the input reads "Online notice, 120, minutes".
  - `plaintext`: the value followed by the unit as one line of static text,
    "120 minutes". An input group around a borderless input would leave the
    unit at the far edge of the row in a grey box. An empty value shows
    neither, rather than a unit with nothing to qualify. A prefix symbol
    sits against the value, anything else is spaced ("£120", "approx. 120";
    see utils/affixText). This is the library's ONE plaintext rendering for a
    value with or without a unit: a plaintext number ("120"), percentage
    ("20%") and DXCurrencyInput ("£12.50") use it too (#260).
-->
<template>
    <div
        v-if="plaintext"
        class="form-control-plaintext dx-field-affix-plaintext"
    ><template v-if="$slots.append">{{ valueWithPrepend }}<template v-if="valueWithPrepend !== ''">{{ " " }}<!--
          @slot Plaintext only: content after the value, in place of the `append` text (DXCurrencyInput passes its own `#append` slot here).
        --><slot name="append" /></template></template><template v-else>{{ valueWithUnits }}</template></div>
    <DInputGroup v-else class="dx-field-affix">
        <template v-if="prepend" #prepend>
            <span :id="prependId" class="input-group-text">{{ prepend }}</span>
        </template>
        <!--
          @slot The input.
          @binding {string | undefined} describedBy The value for the input's `aria-describedby`: the affix cells' ids, after the consumer's own.
        -->
        <slot :described-by="describedBy" />
        <template v-if="append" #append>
            <span :id="appendId" class="input-group-text">{{ append }}</span>
        </template>
    </DInputGroup>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import DInputGroup from "../base/DInputGroup.vue";
import { withAppendText, withPrependText } from "../../utils/affixText";

interface Props {
    /** Resolved leading text. Empty or undefined: no leading cell. */
    prepend?: string;

    /** Resolved trailing text. Empty or undefined: no trailing cell. */
    append?: string;

    /** Show the value and its unit as static text instead of the group. */
    plaintext?: boolean;

    /** The value as the input shows it (plaintext only). */
    value?: unknown;

    /** The consumer's own `aria-describedby` (from `inputProps`), kept first. */
    consumerDescribedBy?: string;

    /** The value is a number's text (plaintext only): a negative's minus
     *  goes before a currency-sign prepend, "-£5". */
    numeric?: boolean;
}

const props = defineProps<Props>();

const idBase = useId();
const prependId = `${idBase}-prepend`;
const appendId = `${idBase}-append`;

const describedBy = computed<string | undefined>(() => {
    const ids = [
        props.consumerDescribedBy,
        props.prepend ? prependId : undefined,
        props.append ? appendId : undefined,
    ].filter((id): id is string => id !== undefined && id !== "");
    return ids.length > 0 ? ids.join(" ") : undefined;
});

// The plaintext line, from props only (an `append` slot is chosen in the
// template, which re-runs whenever the slot comes or goes): "£120" but
// "approx. 120"; "20%" but "120 minutes" (utils/affixText).
const valueWithPrepend = computed(() => {
    const value = props.value;
    if (value === null || value === undefined) return "";
    return withPrependText(props.prepend, String(value), { numeric: props.numeric });
});

const valueWithUnits = computed(() => withAppendText(valueWithPrepend.value, props.append));
</script>
