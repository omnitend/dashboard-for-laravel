import { useForm, type UseFormReturn } from "./useForm";
import type { FieldDefinition } from "../types";
import { resolveFieldDefault } from "../utils/formSchema";

/**
 * Extended field definition that includes default value
 */
export interface FormFieldDefinition<TValue = any> extends FieldDefinition {
    /**
     * Default/initial value for the field. Optional: when omitted, the field
     * seeds from its type (`false` for checkbox/switch, `[]` for
     * checkbox-group/switch-list/repeater, `0` for numerics, `""` otherwise) —
     * previously the type required this even though the runtime had a
     * fallback, so typed consumers could never use it.
     */
    default?: TValue;
}

/**
 * The form data type `defineForm` infers from a list of field definitions.
 * Exported for a helper that wraps `defineForm` with a generic list of its
 * own: it cannot pass that list straight through (the unknown-option check
 * cannot be evaluated for a type parameter), so it casts and declares its
 * return type:
 *
 * ```ts
 * function defineAppForm<const TFields extends readonly FormFieldDefinition[]>(
 *     fields: TFields,
 * ): DefineFormReturn<InferFormData<TFields>> {
 *     return defineForm(fields as readonly FormFieldDefinition[]) as unknown as
 *         DefineFormReturn<InferFormData<TFields>>;
 * }
 * ```
 */
export type InferFormData<TFields extends readonly FormFieldDefinition[]> = {
    [K in TFields[number] as K["key"]]: K["default"];
};

/**
 * One field with every key `FormFieldDefinition` does not declare typed as
 * `UnknownFieldOption`, so a misspelt option is an error at that key (#239). TypeScript
 * runs no excess-property check against a generic constraint, which is how
 * `attrs: {...}` (the option is `inputProps`) used to compile and then be
 * ignored. A repeater's sub-fields (`fields`) are checked the same way.
 *
 * A field whose type has a string index signature (`FormFieldDefinition &
 * Record<string, unknown>`) carries extra keys by declaration, so it is left
 * alone.
 */
/**
 * What an unknown key is typed as, so the compiler's message names it:
 * "... is not assignable to type 'UnknownFieldOption<"attrs">'". An object
 * type on purpose: `never`, or a string literal, would collapse the whole
 * field to `never` when the misspelt option's value is itself a literal,
 * and the error would then land on every key of the field.
 */
interface UnknownFieldOption<TKey> {
    readonly unknownFieldOption: TKey;
}

type KnownFieldKeysOnly<TField> = string extends keyof TField
    ? TField
    : {
          [K in keyof TField]: K extends keyof FormFieldDefinition
              ? K extends "fields"
                  ? KnownFieldKeysOnlyIn<TField[K]>
                  : TField[K]
              : UnknownFieldOption<K>;
      };

/**
 * `KnownFieldKeysOnly` over each field of a list written inline, which the
 * `const` type parameter infers as a TUPLE. A list of unknown length (an
 * array typed elsewhere: `FormFieldDefinition[]`, or an app's own `AppField[]`
 * with keys of its own) is passed through unchecked: its element type was
 * declared, not misspelt.
 */
type KnownFieldKeysOnlyIn<TFields> = TFields extends readonly unknown[]
    ? number extends TFields["length"]
        ? TFields
        : { [Index in keyof TFields]: KnownFieldKeysOnly<TFields[Index]> }
    : TFields;

/**
 * Return type for defineForm
 */
export interface DefineFormReturn<TData extends Record<string, any>> {
    form: UseFormReturn<TData>;
    fields: FieldDefinition[];
}

/**
 * Define a form with type-safe field definitions.
 * Reduces duplication by inferring initial values from field definitions.
 *
 * @example
 * const { form, fields } = defineForm([
 *   { key: "email", type: "email", label: "Email", default: "", required: true },
 *   { key: "password", type: "password", label: "Password", default: "", required: true },
 *   { key: "remember", type: "checkbox", label: "Remember me", default: false },
 * ] as const);
 */
export function defineForm<const TFields extends readonly FormFieldDefinition[]>(
    fieldDefinitions: TFields & KnownFieldKeysOnlyIn<TFields>,
): DefineFormReturn<InferFormData<TFields>> {
    type FormData = InferFormData<TFields>;

    // Extract initial data from field definitions. Seeding (definedness over
    // nullishness so a `null` default survives — #122/#125 — plus a type-aware
    // fallback and deep-cloning) is the shared `resolveFieldDefault` rule, so
    // every seeding site (defineForm / useResourceEditor / DXRepeater) agrees
    // by construction (#134).
    const initialData = fieldDefinitions.reduce(
        (acc, field) => {
            acc[field.key] = resolveFieldDefault(field);
            return acc;
        },
        {} as Record<string, any>,
    ) as FormData;

    // Create form instance
    const form = useForm<FormData>(initialData);

    // Strip 'default' property from fields for OForm compatibility
    const fields: FieldDefinition[] = fieldDefinitions.map(
        ({ default: _default, ...field }) => field,
    );

    return { form, fields };
}
