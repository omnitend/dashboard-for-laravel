// Import theme styles so they're included in the build
import '../css/theme.scss';

// Re-export everything from Bootstrap Vue Next for complete control
export * from 'bootstrap-vue-next';

// Extended components (custom functionality beyond Bootstrap Vue Next)
export { default as DXDashboard } from "./components/extended/DXDashboard.vue";
export { default as DXForm } from "./components/extended/DXForm.vue";
export { default as DXFormErrorSummary } from "./components/extended/DXFormErrorSummary.vue";
export { default as DXField } from "./components/extended/DXField.vue";
export { default as DXFieldLabel } from "./components/extended/DXFieldLabel.vue";
export { default as DXModalActions } from "./components/extended/DXModalActions.vue";
export { default as DXSaveButton } from "./components/extended/DXSaveButton.vue";
export { default as DXLoading } from "./components/extended/DXLoading.vue";
export { default as DXSwitch } from "./components/extended/DXSwitch.vue";
export { default as DXCurrencyInput } from "./components/extended/DXCurrencyInput.vue";
export { default as DXNumberStepper } from "./components/extended/DXNumberStepper.vue";
export { default as DXStatCard } from "./components/extended/DXStatCard.vue";
// Chart components moved to the `@omnitend/dashboard-for-laravel/charts` entry
// (#142) so chart.js / vue-chartjs stay genuinely optional peers — the main
// entry no longer references them. See resources/js/charts.ts.
export { default as DXRepeater } from "./components/extended/DXRepeater.vue";
export { default as DXStackingTable } from "./components/extended/DXStackingTable.vue";
/**
 * @deprecated Use `DXForm`. `DXBasicForm` is a thin wrapper around `DXForm`
 * (a flat form is just `DXForm` without a `tabs` prop) that logs a one-time
 * deprecation warning. It will be removed in a future major version.
 */
export { default as DXBasicForm } from "./components/extended/DXBasicForm.vue";
export { default as DXTable } from "./components/extended/DXTable.vue";
export { default as DXTablePagination } from "./components/extended/DXTablePagination.vue";
export { default as DXDashboardSidebar } from "./components/extended/DXDashboardSidebar.vue";
export { default as DXDashboardNavbar } from "./components/extended/DXDashboardNavbar.vue";
export { default as DXUserAvatar } from "./components/extended/DXUserAvatar.vue";

// Base components (wrapped Bootstrap with theming)
export { default as DAccordion } from "./components/base/DAccordion.vue";
export { default as DAccordionItem } from "./components/base/DAccordionItem.vue";
export { default as DAlert } from "./components/base/DAlert.vue";
export { default as DApp } from "./components/base/DApp.vue";
export { default as DAspect } from "./components/base/DAspect.vue";
export { default as DAutocomplete } from "./components/base/DAutocomplete.vue";
export type { AutocompleteProvider } from "./components/base/DAutocomplete.vue";
export { default as DAvatar } from "./components/base/DAvatar.vue";
export { default as DBadge } from "./components/base/DBadge.vue";
export { default as DBreadcrumb } from "./components/base/DBreadcrumb.vue";
export { default as DButton } from "./components/base/DButton.vue";
export { default as DButtonGroup } from "./components/base/DButtonGroup.vue";
export { default as DButtonToolbar } from "./components/base/DButtonToolbar.vue";
export { default as DCard } from "./components/base/DCard.vue";
// Re-export the real BCarousel/BCarouselSlide (not wrappers): BCarousel
// collects its slides by scanning slot vnodes for the BCarouselSlide
// component type, so wrapper components in between break slide registration
// in bvn 0.45. (Most components are safely wrapped; carousel is the exception.)
export { BCarousel as DCarousel } from "bootstrap-vue-next";
export { BCarouselSlide as DCarouselSlide } from "bootstrap-vue-next";
export { default as DCol } from "./components/base/DCol.vue";
export { default as DCollapse } from "./components/base/DCollapse.vue";
export { default as DContainer } from "./components/base/DContainer.vue";
export { default as DDropdown } from "./components/base/DDropdown.vue";
export { default as DDropdownDivider } from "./components/base/DDropdownDivider.vue";
export { default as DDropdownItem } from "./components/base/DDropdownItem.vue";
export { default as DForm } from "./components/base/DForm.vue";
export { default as DFormCheckbox } from "./components/base/DFormCheckbox.vue";
export { default as DFormCheckboxGroup } from "./components/base/DFormCheckboxGroup.vue";
export { default as DFormFile } from "./components/base/DFormFile.vue";
export { default as DFormGroup } from "./components/base/DFormGroup.vue";
export { default as DFormInput } from "./components/base/DFormInput.vue";
export { default as DFormInvalidFeedback } from "./components/base/DFormInvalidFeedback.vue";
export { default as DFormValidFeedback } from "./components/base/DFormValidFeedback.vue";
export { default as DFormOtp } from "./components/base/DFormOtp.vue";
export { default as DFormRadio } from "./components/base/DFormRadio.vue";
export { default as DFormRadioGroup } from "./components/base/DFormRadioGroup.vue";
export { default as DFormSelect } from "./components/base/DFormSelect.vue";
export { default as DFormSpinbutton } from "./components/base/DFormSpinbutton.vue";
export { default as DFormTags } from "./components/base/DFormTags.vue";
export { default as DFormText } from "./components/base/DFormText.vue";
export { default as DFormTextarea } from "./components/base/DFormTextarea.vue";
export { default as DImage } from "./components/base/DImage.vue";
export { default as DInputGroup } from "./components/base/DInputGroup.vue";
export { default as DLink } from "./components/base/DLink.vue";
export { default as DListGroup } from "./components/base/DListGroup.vue";
export { default as DListGroupItem } from "./components/base/DListGroupItem.vue";
export { default as DModal } from "./components/base/DModal.vue";
export { default as DNav } from "./components/base/DNav.vue";
export { default as DNavbar } from "./components/base/DNavbar.vue";
export { default as DNavbarBrand } from "./components/base/DNavbarBrand.vue";
export { default as DNavbarNav } from "./components/base/DNavbarNav.vue";
export { default as DNavbarToggle } from "./components/base/DNavbarToggle.vue";
export { default as DNavItem } from "./components/base/DNavItem.vue";
export { default as DOffcanvas } from "./components/base/DOffcanvas.vue";
export { default as DOverlay } from "./components/base/DOverlay.vue";
export { default as DPagination } from "./components/base/DPagination.vue";
export { default as DPlaceholder } from "./components/base/DPlaceholder.vue";
export { default as DPopover } from "./components/base/DPopover.vue";
export { default as DProgress } from "./components/base/DProgress.vue";
export { default as DRow } from "./components/base/DRow.vue";
export { default as DSpinner } from "./components/base/DSpinner.vue";
export { default as DTable } from "./components/base/DTable.vue";
/*
 * DTab is a RAW RE-EXPORT of BTab, not a wrapper — same exception as
 * DCarouselSlide above, and for the same reason.
 *
 * BTabs decides which tab to activate on mount by scanning its slot vnodes for
 * the BTab component type (its initial-selection branch is gated on
 * `tabElementsArray.length > 0`). A wrapper component in between hides that, so
 * BTabs found no tabs to select and NO pane got `active`/`show`: the nav
 * rendered and every body was invisible until the user clicked (#119).
 *
 * Bisected — BTabs+BTab and DTabs+BTab both activate the first tab; BTabs+DTab
 * does not. So it is the child wrapper, and only the child, that has to go.
 */
export { BTab as DTab } from "bootstrap-vue-next";
export { default as DTabs } from "./components/base/DTabs.vue";
export { default as DToast } from "./components/base/DToast.vue";
export { default as DToaster } from "./components/base/DToaster.vue";
export { default as DTooltip } from "./components/base/DTooltip.vue";

// Composables
export { useForm } from "./composables/useForm";
export { defineForm } from "./composables/defineForm";
export { useToast } from "./composables/useToast";
export type { UseToastReturn, ToastCreateOptions } from "./composables/useToast";
export { useContainerWidth } from "./composables/useContainerWidth";

// Utils
export { api } from "./utils/api";
// Pure form-schema helpers (#134) — the single source of defaulting, cloning,
// predicate resolution, visibility and submission-eligibility.
export {
    defaultValueForType,
    cloneDefault,
    resolveFieldDefault,
    resolvePredicate,
    isFieldVisible,
    isSubmittableField,
} from "./utils/formSchema";
// Which field a validation-error key belongs to (#194): the one rule the
// error summary, tab selection and scrolling share.
export {
    resolveErrorTargets,
    humaniseErrorKey,
} from "./utils/formErrorTargets";
// DXTable's itemName casing (#267), for apps that draw their own matching
// buttons and titles.
export { titleCaseItemName, capitaliseFirst } from "./utils/itemNameCase";

// Types
export type {
    FieldType,
    FieldOption,
    FieldDefinition,
    FormTab,
    MaybeFn,
    OptionsLoader,
    PasswordActionsSlotProps,
    EditPasswordActionsSlotProps,
    // Strict, discriminated field types (#131) — opt-in; canonical in a future
    // major. `FieldDef` is the union; the rest are its per-type members.
    FieldDef,
    BaseFieldDef,
    TextFieldDef,
    PasswordFieldDef,
    NumberFieldDef,
    DateFieldDef,
    CurrencyFieldDef,
    PercentageFieldDef,
    TextareaFieldDef,
    SelectFieldDef,
    AutocompleteFieldDef,
    CheckboxFieldDef,
    CheckboxGroupFieldDef,
    SwitchFieldDef,
    SwitchListFieldDef,
    RadioFieldDef,
    FileFieldDef,
    ComponentFieldDef,
    RepeaterFieldDef,
} from "./types";

export type {
    ValidationErrors,
    FormError,
    FormSubmitOptions,
    FormState,
    UseFormReturn,
    SubmitFailure,
    FailedRow,
} from "./composables/useForm";

export type {
    ErrorTarget,
    ResolveErrorTargetsOptions,
} from "./utils/formErrorTargets";

export type { ErrorSummarySelection } from "./components/extended/DXFormErrorSummary.vue";

export type {
    FormFieldDefinition,
    DefineFormReturn,
    InferFormData,
} from "./composables/defineForm";

export type {
    ContainerWidthTarget,
    UseContainerWidthOptions,
    UseContainerWidthReturn,
} from "./composables/useContainerWidth";

export type {
    ApiError,
    ApiResponse,
} from "./utils/api";

export type {
    TableField,
    PaginationData,
    BTableSortBy,
    BTableProvider,
    EditTab,
    BTableProviderContext,
    DXTableApiAdapter,
    DXTableSource,
} from "./components/extended/DXTable.vue";

export type {
    NavigationItem,
    NavigationGroup,
    Navigation,
    NavigationItemOf,
    NavbarSearchAlign,
    NavbarActionsOnMobile,
    SidebarVariant,
    DashboardUser,
    DashboardNavbarSlots,
    DashboardSidebarSlots,
    DashboardSlotExtras,
    DashboardSlots,
    PrefixedDashboardSlots,
} from "./types/navigation";
