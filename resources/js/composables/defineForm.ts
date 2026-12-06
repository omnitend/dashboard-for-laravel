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
    [K in TFields[number] as K["key"]]: FieldDataType<K>;
};

/*
 * The data type of one field (#284). `defineForm` infers its list with a
 * `const` type parameter, so a default written inline arrives as its LITERAL
 * type (`""`, `false`, `0`, `readonly []`), which is the default's value and
 * not the kind of value the field holds. The rules, in order:
 *
 * - no default (or `undefined`): the type the runtime seeds from the field's
 *   `type` (`TypeDefault`, the type-level twin of `defaultValueForType`);
 * - `null`: that same type, or `null`;
 * - a single literal: its primitive (`"" → string`, `0 → number`,
 *   `false → boolean`);
 * - a readonly TUPLE (only inline `const` inference produces one): an array
 *   of its widened elements; the type's own default when it is empty; and
 *   for a repeater with a `fields` tuple, rows typed from those sub-fields
 *   (new rows are added from `fields`, whatever the seed rows held);
 * - anything else is a type the consumer WROTE (`[] as Line[]`, `[] as
 *   readonly Line[]`, `null as string | null`, `"draft" as Status`, a
 *   branded string, an enum member, `any`) and is kept.
 *
 * A union is never widened: `const` inference gives a single literal, so a
 * union was asserted (or is `boolean`, which is already wide). That holds
 * inside an inline tuple's elements and their members too.
 */
type FieldDataType<TField> = "default" extends keyof TField
    ? DefaultDataType<TField, TField["default"]>
    : TypeDefault<TField>;

type DefaultDataType<TField, TDefault> =
    IsAny<TDefault> extends true
        ? any
        : [TDefault] extends [undefined]
          ? TypeDefault<TField>
          : [TDefault] extends [null]
            ? TypeDefault<TField> | null
            : IsUnion<TDefault> extends true
              ? TDefault
              : TDefault extends readonly unknown[]
                ? IsInlineTuple<TDefault> extends true
                    ? InlineTupleDataType<TField, TDefault>
                    : TDefault
                : WidenLiteral<TDefault>;

/** Readonly AND of known length: what `const` inference makes of `[...]`.
 *  `[] as readonly Line[]` has an unknown length and `[] as Line[]` is
 *  mutable; both were written and are kept. */
type IsInlineTuple<TValue extends readonly unknown[]> = TValue extends unknown[]
    ? false
    : number extends TValue["length"]
      ? false
      : true;

type InlineTupleDataType<TField, TTuple extends readonly unknown[]> = TField extends {
    type: "repeater";
    fields: infer TSubFields extends readonly FormFieldDefinition[];
}
    ? // `fields` is declared as a mutable array, so an inline list is
      // inferred as a MUTABLE tuple: known length is the whole test here.
      number extends TSubFields["length"]
        ? WidenTuple<TField, TTuple>
        : Array<InferFormData<TSubFields>>
    : WidenTuple<TField, TTuple>;

type WidenTuple<TField, TTuple extends readonly unknown[]> = TTuple extends readonly []
    ? ArrayOr<TypeDefault<TField>>
    : Array<{ [Index in keyof TTuple]: WidenConst<TTuple[Index]> }[number]>;

type IsAny<TValue> = 0 extends 1 & TValue ? true : false;

/** What `defaultValueForType` seeds, as a type. Kinds whose value shape the
 *  field does not determine (a select's option values, a custom component, an
 *  upload) are `any`: the runtime seed (`""` or `null`) says nothing about
 *  what they hold. Keep in step with `defaultValueForType`. */
type TypeDefault<TField> = TField extends { type: infer TType }
    ? [TType] extends ["checkbox" | "switch"]
        ? boolean
        : [TType] extends ["number" | "currency" | "percentage"]
          ? number
          : [TType] extends ["repeater"]
            ? TField extends { fields: infer TSubFields extends readonly FormFieldDefinition[] }
                ? Array<InferFormData<TSubFields>>
                : Array<Record<string, any>>
            : [TType] extends ["checkbox-group" | "switch-list"]
              ? any[]
              : [TType] extends [
                      | "text"
                      | "email"
                      | "password"
                      | "url"
                      | "tel"
                      | "date"
                      | "datetime-local"
                      | "datetime"
                      | "time"
                      | "textarea",
                  ]
                ? string
                : any
    : any;

type ArrayOr<TValue> = TValue extends unknown[] ? TValue : any[];

type IsUnion<TValue, TWhole = TValue> = TValue extends unknown
    ? [TWhole] extends [TValue]
        ? false
        : true
    : never;

/** A literal to its primitive. A branded or template-literal string, and any
 *  non-literal, come back unchanged (the `infer` round trip only reproduces
 *  the type itself for a true literal). */
type WidenLiteral<TValue> = TValue extends string
    ? TValue extends `${infer TText}`
        ? TText extends TValue
            ? string
            : TValue
        : TValue
    : TValue extends number
      ? `${TValue}` extends `${infer TNumber extends number}`
          ? TNumber extends TValue
              ? number
              : TValue
          : TValue
      : TValue extends boolean
        ? boolean
        : TValue extends bigint
          ? bigint
          : TValue;

/** One element or member inside an inline tuple, where everything was
 *  `const`-inferred: nested tuples to arrays, object members to writable
 *  primitives. A union was asserted and is kept; a bare `null`/`undefined`
 *  member says nothing about what the member holds, so it is `any`
 *  (`[{ product_id: null }]` must accept an id). */
type WidenConst<TValue> =
    IsAny<TValue> extends true
        ? any
        : [TValue] extends [null | undefined]
          ? any
          : IsUnion<TValue> extends true
            ? TValue
            : TValue extends string | number | boolean | bigint
              ? WidenLiteral<TValue>
              : TValue extends readonly unknown[]
                ? IsInlineTuple<TValue> extends true
                    ? Array<{ [Index in keyof TValue]: WidenConst<TValue[Index]> }[number]>
                    : TValue
                : TValue extends (...args: any[]) => unknown
                  ? TValue
                  : TValue extends Date | File | Blob | Map<any, any> | Set<any>
                    ? TValue
                    : TValue extends object
                      ? { -readonly [K in keyof TValue]: WidenConst<TValue[K]> }
                      : TValue;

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
