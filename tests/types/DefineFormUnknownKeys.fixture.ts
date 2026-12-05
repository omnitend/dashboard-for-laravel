/*
 * Type-level test, compiled by `npm run typecheck` (tests/types/tsconfig.json).
 * #239: `defineForm` takes its fields through a generic, and TypeScript runs
 * no excess-property check against a generic constraint, so a misspelt field
 * option (`attrs` for `inputProps`) compiled and was ignored at runtime.
 * Each `@ts-expect-error` is a misuse that must stay an error; an unused
 * directive fails the check. The rest pins that valid forms still compile
 * and that the data type is still inferred from the fields.
 */
import {
    defineForm,
    type DefineFormReturn,
    type FormFieldDefinition,
    type InferFormData,
} from '../../resources/js/composables/defineForm';

type Equal<Left, Right> =
    (<T>() => T extends Left ? 1 : 2) extends <T>() => T extends Right ? 1 : 2
        ? true
        : false;
type Expect<T extends true> = T;

// ——— valid forms still compile, with and without `as const`
export const valid = defineForm([
    { key: 'email', type: 'email', label: 'Email', default: '', required: true },
    { key: 'remember', type: 'checkbox', label: 'Remember me', default: false },
    {
        key: 'code',
        type: 'text',
        inputProps: { autocomplete: 'one-time-code', inputmode: 'numeric' },
    },
    {
        key: 'lines',
        type: 'repeater',
        default: [] as Array<{ price: number }>,
        fields: [{ key: 'price', type: 'currency', label: 'Price' }],
    },
]);

export const validAsConst = defineForm([
    { key: 'name', type: 'text', default: '' },
    { key: 'age', type: 'number', default: 0 },
] as const);

// ——— a list typed elsewhere (built in a loop, shared between forms) still passes
const sharedFields: FormFieldDefinition[] = [
    { key: 'name', type: 'text' },
    { key: 'lines', type: 'repeater', fields: [{ key: 'price', type: 'currency' }] },
];
export const fromTypedList = defineForm(sharedFields);

// ——— an app's own field type, with keys of its own, still passes as a list
interface AppField extends FormFieldDefinition {
    column: string;
    audited?: boolean;
}
declare const appFields: AppField[];
export const fromAppFields = defineForm(appFields);

declare const taggedFields: Array<FormFieldDefinition & Record<string, unknown>>;
export const fromTaggedFields = defineForm(taggedFields);

// ——— and inline, on a field that carries arbitrary extra keys by declaration
declare const taggedField: FormFieldDefinition & Record<string, unknown>;
export const inlineWithTagged = defineForm([taggedField, { key: 'name', type: 'text' }]);

// ——— a helper that forwards a generic list (the cast is the documented way)
export function defineAuditedForm<const TFields extends readonly FormFieldDefinition[]>(
    fieldDefinitions: TFields,
): DefineFormReturn<InferFormData<TFields>> {
    return defineForm(
        fieldDefinitions as readonly FormFieldDefinition[],
    ) as unknown as DefineFormReturn<InferFormData<TFields>>;
}
export const viaHelper = defineAuditedForm([{ key: 'name', type: 'text', default: '' as string }]);
export type HelperKeepsTheDataType = Expect<Equal<typeof viaHelper.form.data.name, string>>;

// ——— function-valued options keep their parameter types
export const functionOptions = defineForm([
    {
        key: 'lines',
        type: 'repeater',
        rowLabel: (row, index) => `${row.name} ${index.toFixed(0)}`,
        fields: [
            {
                key: 'options',
                type: 'repeater',
                // ——— and a typo two levels down is still caught
                // @ts-expect-error the option is `addLabel`
                fields: [{ key: 'name', type: 'text', add_label: 'Add' }],
            },
        ],
    },
]);

// ——— the data type is still inferred from the fields
export type EmailIsAString = Expect<
    typeof valid.form.data.email extends string ? true : false
>;
export type RememberIsABoolean = Expect<
    typeof valid.form.data.remember extends boolean ? true : false
>;
export type LinesAreRows = Expect<
    Equal<typeof valid.form.data.lines, Array<{ price: number }>>
>;
// @ts-expect-error a key no field defines is not on the data
export const noSuchField = valid.form.data.nope;

// ——— an unknown option is an error
export const typoOption = defineForm([
    {
        key: 'code',
        type: 'text',
        // @ts-expect-error the option is `inputProps`
        attrs: { autocomplete: 'one-time-code' },
    },
]);

export const typoOptionAsConst = defineForm([
    {
        key: 'code',
        type: 'text',
        // @ts-expect-error the option is `placeholder`
        placeHolder: 'Code',
    },
] as const);

// ——— also on a repeater's sub-fields
export const typoInSubField = defineForm([
    {
        key: 'lines',
        type: 'repeater',
        fields: [
            {
                key: 'price',
                type: 'currency',
                // @ts-expect-error the option is `currencySymbol`
                currency_symbol: '£',
            },
        ],
    },
]);

// ——— a known option of the wrong type is still an error (as before)
export const wrongType = defineForm([
    // @ts-expect-error a label is a string or a function
    { key: 'a', type: 'text', label: 123 },
]);
