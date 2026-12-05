<!--
  @component
  Internal edit/create modal for `DXTable` (#129). Renders the `DModal` +
  `DXForm` and maps DXTable's `edit-value`/`edit-span`/`edit-password-actions`/
  `tab-*` slots onto DXForm's `value`/`span`/`password-actions`/`tab-*` slots, providing the row context and a `close`
  handle. Extracted so `DXTable` is a thin façade over the table render, the
  pagination, the editor logic (`useResourceEditor`) and this modal — rather than
  owning all four.

  The edit-modal slots reach here forwarded from DXTable (consumer → DXTable →
  here → DXForm). This component computes which keyed slots the consumer actually
  provided from its OWN `$slots`, so the slot-plumbing lives entirely with the
  modal, not the composable.
-->
<template>
    <DModal
        :model-value="show"
        :title="title"
        :size="size"
        @update:model-value="emit('update:show', $event)"
    >
        <!-- Loading the full record for edit (showUrl fetch) -->
        <div
            v-if="loading"
            class="dx-edit-loading d-flex align-items-center gap-2 text-muted mb-3"
        >
            <DSpinner small />
            <span>Loading…</span>
        </div>

        <!-- Edit/create form (tabbed when tabs provided, flat otherwise).

             Keyed per modal open: the form OBJECT is created once and then
             reseeded in place for each row, so without a key Vue reuses the
             same DXField instances across records — and any per-field UI
             state rides along with them. That leaked a revealed password
             from one row into the next. The key gives each record a fresh
             field subtree; the data still lives in `form`, so nothing
             is lost by remounting. -->
        <!-- Tabs stay bare here: the modal body already provides the panel
             boundary, so DXForm's default card-panel-around-tabs (#159) would be
             redundant nested chrome inside the modal. -->
        <!-- Not editable while the full record is loading (showUrl): the
             response reseeds the form, so anything typed before it lands would
             be silently replaced. `disabled` greys and blocks the native
             controls (Bootstrap styles :disabled); `inert` also blocks focus,
             clicks and keystrokes for custom slot controls that are not form
             elements (a contenteditable, an editor widget). Save and Delete are
             disabled for the same window in the footer. -->
        <fieldset
            v-if="form"
            class="dx-edit-fieldset"
            :disabled="loading"
            :inert="loading"
            :aria-busy="loading ? 'true' : undefined"
        >
            <DXForm
                ref="innerForm"
                :key="formInstanceKey"
                :active-tab="activeTab"
                :form="form"
                :fields="fields"
                :tabs="tabs"
                :layout="layout"
                :label-cols="labelCols"
                :card="card"
                :card-tabs="false"
                :context="item ?? undefined"
                :show-submit="false"
                error-summary="external"
                @update:active-tab="emit('update:activeTab', $event)"
                @submit="emit('save')"
            >
                <!-- Forward DXTable's edit-value(key) → DXForm value(key) -->
                <template
                    v-for="key in editValueSlotKeys"
                    :key="`ev-${key}`"
                    #[`value(${key})`]="sp"
                >
                    <!--
                      @slot Custom input for field `<key>` in the edit/create modal, forwarded to DXForm. Name it `edit-value(<fieldKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {any} value The current field value.
                      @binding {Function} update Call with a new value to update the field.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                      @binding {object} field The field definition.
                    -->
                    <slot
                        :name="`edit-value(${key})`"
                        :item="item"
                        :value="sp.value"
                        :update="sp.update"
                        :set-field="sp.setField"
                        :field="sp.field"
                    />
                </template>

                <!-- Forward edit-span(key) → span(key) -->
                <template
                    v-for="key in editSpanSlotKeys"
                    :key="`es-${key}`"
                    #[`span(${key})`]="sp"
                >
                    <!--
                      @slot Full-width custom content for field `<key>` in the edit/create modal, forwarded to DXForm's span slot. Name it `edit-span(<fieldKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {any} value The current field value.
                      @binding {Function} update Call with a new value to update the field.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                      @binding {Function} close Call to close the edit modal.
                    -->
                    <slot
                        :name="`edit-span(${key})`"
                        :item="item"
                        :value="sp.value"
                        :update="sp.update"
                        :set-field="sp.setField"
                        :close="close"
                    />
                </template>

                <!-- Forward edit-password-actions(key) → password-actions(key):
                     content after the password input group (input and eye),
                     with a handle on dfl's own reveal (eye) state. -->
                <template
                    v-for="key in editPasswordActionsSlotKeys"
                    :key="`epa-${key}`"
                    #[`password-actions(${key})`]="sp"
                >
                    <!--
                      @slot Extra controls beside password field `<key>`'s input in the edit/create modal, after its input group (the input and the reveal (eye) toggle); wraps below the input when the row is too narrow — e.g. a "Generate password" button. Name it `edit-password-actions(<fieldKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {any} value The current field value.
                      @binding {Function} update Call with a new value to update the field.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                      @binding {boolean} revealed Whether the password is currently shown as plain text.
                      @binding {Function} setRevealed Call with true to show the password (as the eye does) or false to mask it.
                      @binding {boolean} disabled Whether the field is disabled or read-only.
                      @binding {object} field The field definition.
                    -->
                    <slot
                        :name="`edit-password-actions(${key})`"
                        :item="item"
                        :value="sp.value"
                        :update="sp.update"
                        :set-field="sp.setField"
                        :revealed="sp.revealed"
                        :set-revealed="sp.setRevealed"
                        :disabled="sp.disabled"
                        :field="sp.field"
                    />
                </template>

                <!-- Forward tab-content / tab-before / tab-after slots -->
                <template
                    v-for="key in tabContentSlotKeys"
                    :key="`tc-${key}`"
                    #[`tab-content(${key})`]="sp"
                >
                    <!--
                      @slot Replaces the auto-rendered fields of edit-modal tab `<key>` with custom content. Name it `tab-content(<tabKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {object} tab The tab definition.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                    -->
                    <slot :name="`tab-content(${key})`" :item="item" :tab="sp.tab" :set-field="sp.setField" />
                </template>
                <template
                    v-for="key in tabBeforeSlotKeys"
                    :key="`tb-${key}`"
                    #[`tab-before(${key})`]="sp"
                >
                    <!--
                      @slot Custom content rendered before the fields of edit-modal tab `<key>`. Name it `tab-before(<tabKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {object} tab The tab definition.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                    -->
                    <slot :name="`tab-before(${key})`" :item="item" :tab="sp.tab" :set-field="sp.setField" />
                </template>
                <template
                    v-for="key in tabAfterSlotKeys"
                    :key="`taf-${key}`"
                    #[`tab-after(${key})`]="sp"
                >
                    <!--
                      @slot Custom content rendered after the fields of edit-modal tab `<key>`. Name it `tab-after(<tabKey>)`.
                      @binding {object} item The row being edited (null in create mode).
                      @binding {object} tab The tab definition.
                      @binding {Function} setField Call with a field key (or dot path) and a value to write any other field of the form, clearing its error.
                    -->
                    <slot :name="`tab-after(${key})`" :item="item" :tab="sp.tab" :set-field="sp.setField" />
                </template>
            </DXForm>
        </fieldset>

        <template #footer>
            <!-- What the last failed save returned, beside the Save button it
                 answers (#194). The inner DXForm shows no summary or alert of
                 its own while this one lists a failure
                 (`error-summary="external"`; `false` would bring its top
                 alert back), so a failure shows one alert. Rows come from the inner form's own resolution, and a
                 row click drives the inner form's tab and focus. -->
            <DXFormErrorSummary
                v-if="form"
                class="dx-edit-error-summary w-100"
                :form="form"
                :fields="fields"
                :tabs="tabs"
                :context="item ?? undefined"
                :targets="innerForm?.errorTargets ?? null"
                :title="errorSummaryTitle"
                :other-title="errorSummaryOtherTitle"
                @select-target="innerForm?.focusErrorTarget($event)"
            />
            <!-- The actions (#244). One owner decides the layout:
                 `footerStacked` (below), the measured width, held while a
                 footer button has focus. Wide:
                 Delete on the left, Cancel and the commit button on the
                 right. Narrow (a phone, or a small modal on a wide screen):
                 one full-width button per line, commit first, then Cancel,
                 then Delete. The DOM order follows the layout, so Tab order
                 always matches what is on screen; keyed v-for, so Vue MOVES
                 the buttons rather than remounting them. Styles are global
                 (theme.scss) because BModal teleports this markup. No start
                 group without a Delete button; the end group keeps to the
                 right by its own auto margin. -->
            <div
                ref="footerContainer"
                class="dx-edit-footer-container w-100"
                @focusout="onFooterFocusOut"
            >
                <div
                    class="dx-edit-footer d-flex justify-content-between"
                    :class="{ 'dx-edit-footer--stacked': footerStacked }"
                >
                    <template v-for="group in footerGroupOrder" :key="group">
                        <div v-if="group === 'start'" class="dx-edit-footer__start">
                            <DButton
                                variant="danger"
                                :loading="pendingAction === 'delete'"
                                loading-text="Deleting..."
                                :disabled="form?.processing || loading"
                                @click="emit('delete')"
                            >
                                {{ deleteLabel }}
                            </DButton>
                        </div>
                        <div v-else class="dx-edit-footer__end d-flex gap-2">
                            <template v-for="action in endActionOrder" :key="action">
                                <DButton
                                    v-if="action === 'cancel'"
                                    variant="secondary"
                                    @click="close"
                                >
                                    Cancel
                                </DButton>
                                <DButton
                                    v-else
                                    class="dx-edit-footer__commit"
                                    variant="primary"
                                    :loading="pendingAction === 'save'"
                                    :loading-text="isCreateMode ? 'Creating...' : 'Saving...'"
                                    :disabled="form?.processing || loading"
                                    @click="emit('save')"
                                >
                                    {{ isCreateMode ? createLabel : saveLabel }}
                                </DButton>
                            </template>
                        </div>
                    </template>
                </div>
            </div>
        </template>
    </DModal>
</template>

<script setup lang="ts">
import { computed, ref, useSlots, watch } from "vue";
import DModal from "../base/DModal.vue";
import DButton from "../base/DButton.vue";
import DSpinner from "../base/DSpinner.vue";
import DXForm from "./DXForm.vue";
import DXFormErrorSummary from "./DXFormErrorSummary.vue";
import type { EditTab } from "./DXTable.vue";
import type { LabelCols } from "../../types";
import { titleCaseItemName } from "../../utils/itemNameCase";
import { useContainerWidth } from "../../composables/useContainerWidth";

interface Props {
    /** Whether the modal is open (v-model:show). */
    show: boolean;
    /** Modal title. */
    title: string;
    /** Modal size. */
    size?: 'sm' | 'md' | 'lg' | 'xl';
    /** True while the full record is loading via showUrl. */
    loading: boolean;
    /** The edit/create form (a useForm instance), or null before first open. */
    form: any;
    /** Bumped per modal open to remount the DXForm subtree (fresh DXField state). */
    formInstanceKey: number;
    /** Active tab index (v-model:active-tab). */
    activeTab: number;
    /** Field definitions passed to DXForm. */
    fields: any[];
    /** Tab definitions passed to DXForm. */
    tabs?: EditTab[];
    /** The row being edited (null in create mode) — the slot/context row. */
    item: any;
    /** Whether the modal is in create mode (vs edit). */
    isCreateMode: boolean;
    /** Which action is in flight, so Save/Delete show their own loading label. */
    pendingAction: 'save' | 'delete' | null;
    /** Delete endpoint — gates the Delete button. */
    deleteUrl?: string;
    /**
     * Field layout forwarded to the modal's DXForm (defaults handled upstream).
     * Includes `"auto"`, which lets the form stack to vertical when the MODAL is
     * narrow even though the viewport is wide — the container-query case a
     * viewport media query cannot see.
     */
    layout?: 'vertical' | 'horizontal' | 'auto';
    /** Label column width forwarded to DXForm (horizontal layout). */
    labelCols?: LabelCols;
    /** Wrap the modal form in a card (opt-in — off by default). */
    card?: boolean;
    /** Singular item noun for the default button labels (e.g. "customer"). */
    itemName?: string;
    /** Override the Save button label (edit mode). */
    saveText?: string;
    /** Override the Create button label (create mode). */
    createText?: string;
    /** Override the Delete button label. */
    deleteText?: string;
    /** The footer summary's heading for a failure with field errors. */
    errorSummaryTitle?: string;
    /** The footer summary's sub-heading over rows no field owns. */
    errorSummaryOtherTitle?: string;
}

const props = defineProps<Props>();

/**
 * The footer stacks below this container width: 27rem at the theme's 16px
 * base. A 430px phone's full-screen modal leaves 398px for the actions and a
 * 500px (md) modal 466px, so this stacks every phone and an `sm` modal and
 * keeps md and wider on one row.
 */
const EDIT_FOOTER_STACK_BELOW_PX = 432;

const footerContainer = ref<HTMLElement | null>(null);

// The width decides the DESIRED layout. Like DXForm's auto layout and
// DXStackingTable: stacked until measured (`initialWidth` 0, also the SSR
// render), and a 24px band so a scrollbar appearing because the stacked
// footer is taller cannot flip it back. The first measurement arrives in the
// ResizeObserver delivery of the frame the footer is first laid out, and Vue
// patches in that delivery's microtasks, before the frame paints, so a wide
// modal never paints stacked.
const { isBelow: footerWantsStacked } = useContainerWidth(footerContainer, {
    threshold: EDIT_FOOTER_STACK_BELOW_PX,
    hysteresis: 24,
});

/**
 * The APPLIED layout, the one owner of "stacked": the template's DOM order and
 * theme.scss's `.dx-edit-footer--stacked` rules both read it.
 *
 * It follows the desired layout at once, EXCEPT while focus is inside the
 * footer: a new layout reorders the buttons, and moving a focused node blurs
 * it. Restoring focus afterwards does not work in a real modal: BModal's focus
 * trap sees the move as a removal and focuses the dialog after Vue's patch.
 * So with a footer button focused (a phone rotated, a window resized) the old
 * layout stays until focus leaves the footer, and then the new one applies.
 */
const footerStacked = ref<boolean>(footerWantsStacked.value);

const focusIsInFooter = (): boolean => {
    if (typeof document === "undefined") return false;
    const active = document.activeElement;
    return active !== null && footerContainer.value?.contains(active) === true;
};

function applyFooterLayout(): void {
    if (footerStacked.value !== footerWantsStacked.value && !focusIsInFooter()) {
        footerStacked.value = footerWantsStacked.value;
    }
}

// `sync`, so the applied layout changes in the same tick as the measurement
// (the no-flash guarantee above holds for the applied layout too).
watch(footerWantsStacked, applyFooterLayout, { flush: "sync" });

// Focus leaving the footer releases a held layout. Checked after the event:
// during `focusout` the new focus is not set yet, and when the WINDOW loses
// focus `focusout` fires while the button stays the active element (still
// held, so nothing moves under it when the window comes back).
function onFooterFocusOut(): void {
    setTimeout(applyFooterLayout, 0);
}

// Closing (hidden, so no more measurements) or reopening the modal also
// applies whatever is pending, in case focus left without a `focusout`.
watch(() => props.show, () => applyFooterLayout());

/** Delete group, then the Cancel/commit group; reversed when stacked. */
const footerGroupOrder = computed<Array<"start" | "end">>(() => {
    if (!props.deleteUrl || props.isCreateMode) return ["end"];
    return footerStacked.value ? ["end", "start"] : ["start", "end"];
});

/** Cancel then commit on one row; commit first when stacked. */
const endActionOrder = computed<Array<"cancel" | "commit">>(() =>
    footerStacked.value ? ["commit", "cancel"] : ["cancel", "commit"],
);

/** The inner form: its resolved error rows, and focusing an errored field. */
const innerForm = ref<InstanceType<typeof DXForm> | null>(null);

// Title-case the singular item noun for button labels ("customer" → "Customer",
// "sales order" → "Sales Order") — capitalize the first letter of each word.
const capitalizedItem = computed(() => titleCaseItemName(props.itemName));

// Buttons default to item-named copy ("Save Customer" / "Create Customer" /
// "Delete Customer") — clearer than a generic "Save Changes" — overridable per
// action. Falls back to "Save Item" etc. when no `itemName` is set.
const saveLabel = computed(() => props.saveText ?? `Save ${capitalizedItem.value}`);
const createLabel = computed(() => props.createText ?? `Create ${capitalizedItem.value}`);
const deleteLabel = computed(() => props.deleteText ?? `Delete ${capitalizedItem.value}`);

const emit = defineEmits<{
    /** v-model:show — the modal open state changed. */
    'update:show': [value: boolean];
    /** v-model:active-tab — the active tab changed. */
    'update:activeTab': [value: number];
    /** Save was requested (footer button or DXForm submit). */
    save: [];
    /** Cancel/close was requested. */
    cancel: [];
    /** Delete was requested. */
    delete: [];
}>();

// Close the modal — shared by the Cancel button and the `close` binding handed
// to consumers' edit-span slots.
const close = () => emit('cancel');

// Which keyed slots the consumer actually provided (computed from THIS
// component's slots — they're forwarded here from DXTable). Forwarding only the
// provided ones stops DXForm mistaking an always-present wrapper for a real
// custom-value override.
const slots = useSlots();
const fieldKeys = computed<string[]>(() => (props.fields ?? []).map((field: any) => field.key));
const tabKeys = computed<string[]>(() => (props.tabs ?? []).map((tab) => tab.key));

const editValueSlotKeys = computed(() =>
    fieldKeys.value.filter((key) => !!slots[`edit-value(${key})`]),
);
const editSpanSlotKeys = computed(() =>
    fieldKeys.value.filter((key) => !!slots[`edit-span(${key})`]),
);
const editPasswordActionsSlotKeys = computed(() =>
    fieldKeys.value.filter((key) => !!slots[`edit-password-actions(${key})`]),
);
const tabContentSlotKeys = computed(() =>
    tabKeys.value.filter((key) => !!slots[`tab-content(${key})`]),
);
const tabBeforeSlotKeys = computed(() =>
    tabKeys.value.filter((key) => !!slots[`tab-before(${key})`]),
);
const tabAfterSlotKeys = computed(() =>
    tabKeys.value.filter((key) => !!slots[`tab-after(${key})`]),
);
</script>
