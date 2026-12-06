/*
 * Type-level test, compiled by `npm run typecheck` (tests/types/tsconfig.json).
 * #284: `defineForm` infers its fields with a `const` type parameter, so an
 * inline default arrived as its literal type and the form data was typed as
 * the default's VALUE (`""`, `false`, `0`): every typed write failed. A field
 * with no default was `unknown`. Each `Equal` pins one rule of
 * `FieldDataType`; each `@ts-expect-error` is a write that must stay an error.
 */
import { defineForm, type InferFormData } from '../../resources/js/composables/defineForm';

type Equal<Left, Right> =
    (<T>() => T extends Left ? 1 : 2) extends <T>() => T extends Right ? 1 : 2
        ? true
        : false;
type Expect<T extends true> = T;

type Status = 'draft' | 'sent';
type Email = string & { readonly brand: 'Email' };
interface Line {
    price: number;
    kind: 'goods' | 'service';
}

enum Colour {
    Red = 'red',
    Blue = 'blue',
}
enum Level {
    Low,
    High,
}
type Id = number & { readonly brand: 'Id' };
type Path = `id_${string}`;
declare const declaredItem: { readonly kind: 'goods'; price: number };
class Money {
    private readonly pence = 0;
    add(): number {
        return this.pence;
    }
}
declare const mixedType: 'text' | 'number';
declare const unionField:
    | { key: 'either'; type: 'text'; default: 5 }
    | { key: 'either'; type: 'text' };
declare const optionalTuple: readonly [string, number?];
type Overlapping = { readonly k: 'a' } | { readonly k: 'a'; readonly n: 1 };
declare const overlapping: Overlapping;
type EmptyBrand = '' & { readonly brand: 'Empty' };
type Flag = true & { readonly brand: 'Flag' };
declare const existing: { name: string; price: number; supplier_id: number } | undefined;
declare const untyped: any;
// A field typed elsewhere with an OPTIONAL default: `undefined` is dropped
// and the type default added (`any` for a select).
declare const declaredSelect: { key: 'declared'; type: 'select'; default?: string };

const { form } = defineForm([
    // ——— literal defaults widen to their primitive
    { key: 'email', type: 'email', default: '' },
    { key: 'country', type: 'text', default: 'UK' },
    { key: 'remember', type: 'checkbox', default: false },
    { key: 'count', type: 'number', default: 0 },
    { key: 'ratio', type: 'percentage', default: 12.5 },
    { key: 'offset', type: 'number', default: -1 },
    // ——— no default: the type the runtime seeds from `type`
    { key: 'nickname', type: 'text' },
    { key: 'notes', type: 'textarea', default: undefined },
    { key: 'active', type: 'switch' },
    { key: 'price', type: 'currency' },
    { key: 'tags', type: 'checkbox-group' },
    { key: 'supplier_id', type: 'select' },
    { key: 'photo', type: 'image' },
    {
        key: 'rows',
        type: 'repeater',
        fields: [
            { key: 'name', type: 'text' },
            { key: 'qty', type: 'number', default: 1 },
        ],
    },
    // ——— null: the seeded type, or null
    { key: 'due', type: 'date', default: null },
    { key: 'owner_id', type: 'select', default: null },
    // ——— inline arrays
    { key: 'roles', type: 'checkbox-group', default: ['admin', 'staff'] },
    { key: 'none', type: 'checkbox-group', default: [] },
    { key: 'pairs', type: 'component', default: [{ id: 1, label: 'One' }] },
    {
        key: 'emptyRows',
        type: 'repeater',
        default: [],
        fields: [{ key: 'name', type: 'text' }],
    },
    // ——— a type the consumer wrote is kept as written
    { key: 'status', type: 'select', default: 'draft' as Status },
    { key: 'contact', type: 'email', default: '' as Email },
    { key: 'lines', type: 'repeater', default: [] as Line[], fields: [] },
    { key: 'parent', type: 'select', default: null as number | null },
    { key: 'agreed', type: 'checkbox', default: false as boolean },
    { key: 'code', type: 'text', default: 'A' as 'A' | 'B' },
    { key: 'starts', type: 'component', default: new Date() },
    { key: 'frozen', type: 'checkbox-group', default: [] as readonly Status[] },
    { key: 'frozenLines', type: 'component', default: [] as readonly Line[] },
    { key: 'colour', type: 'select', default: Colour.Red as Colour },
    { key: 'anything', type: 'text', default: untyped },
    // ——— an object inside an inline array is `any` (not worked out)
    {
        key: 'seeded',
        type: 'component',
        default: [{ product_id: null, qty: 1, kind: 'goods' as Line['kind'] }],
    },
    // ——— a repeater's rows come from `fields`, whatever the seed rows hold
    {
        key: 'seededRows',
        type: 'repeater',
        default: [{ name: 'First' }],
        fields: [
            { key: 'name', type: 'text' },
            { key: 'qty', type: 'number' },
        ],
    },
    declaredSelect,
    // ——— what the consumer typed is kept; objects in inline arrays are any
    { key: 'id', type: 'number', default: 1 as Id },
    { key: 'path', type: 'text', default: 'id_1' as Path },
    { key: 'declaredRows', type: 'component', default: [declaredItem] },
    { key: 'amounts', type: 'component', default: [new Money()] },
    { key: 'maybe', type: 'component', default: [{ value: null as null | undefined }] },
    { key: 'optional', type: 'component', default: optionalTuple },
    { key: 'address', type: 'component', default: { city: 'Leeds' } },
    // ——— and what was inferred is usable
    { key: 'nested', type: 'component', default: [{ values: [] }] },
    { key: 'level', type: 'select', default: Level.Low },
    { key: 'colourMember', type: 'select', default: Colour.Red },
    { key: 'unchosen', type: 'select', default: '' },
    { key: 'chosen', type: 'select', default: 'UK' },
    { key: 'blank', type: 'radio', default: '' },
    { key: 'mixed', type: mixedType },
    unionField,
    // ——— round 3
    { key: 'overlap', type: 'component', default: overlapping },
    { key: 'overlapList', type: 'component', default: [overlapping] },
    { key: 'emptyBrand', type: 'text', default: '' as EmptyBrand },
    { key: 'emptyBrandSelect', type: 'select', default: '' as EmptyBrand },
    { key: 'flag', type: 'checkbox', default: true as Flag },
    { key: 'editName', type: 'text', default: existing?.name },
    { key: 'editPrice', type: 'currency', default: existing?.price },
    { key: 'editSupplier', type: 'select', default: existing?.supplier_id },
    { key: 'emptyOnText', type: 'text', default: [] },
    { key: 'statuses', type: 'checkbox-group', default: ['draft' as Status] },
    { key: 'grid', type: 'component', default: [[1, 2], ['a']] },
    { key: 'gaps', type: 'component', default: [null, 1] },
    { key: 'selfLiteral', type: 'text', default: 'x' as 'x' },
    // ——— a key repeated (the same field on two tabs) is the union of both
    { key: 'twice', type: 'number', default: 0 },
    { key: 'twice', type: 'text' },
]);

export type Checks = [
    Expect<Equal<typeof form.data.email, string>>,
    Expect<Equal<typeof form.data.country, string>>,
    Expect<Equal<typeof form.data.remember, boolean>>,
    Expect<Equal<typeof form.data.count, number>>,
    Expect<Equal<typeof form.data.ratio, number>>,
    Expect<Equal<typeof form.data.offset, number>>,
    Expect<Equal<typeof form.data.nickname, string>>,
    Expect<Equal<typeof form.data.notes, string>>,
    Expect<Equal<typeof form.data.active, boolean>>,
    Expect<Equal<typeof form.data.price, number>>,
    Expect<Equal<typeof form.data.tags, any[]>>,
    Expect<Equal<typeof form.data.supplier_id, any>>,
    Expect<Equal<typeof form.data.photo, any>>,
    Expect<Equal<typeof form.data.rows, Array<{ name: string; qty: number }>>>,
    Expect<Equal<typeof form.data.due, string | null>>,
    Expect<Equal<typeof form.data.owner_id, any>>,
    Expect<Equal<typeof form.data.roles, string[]>>,
    Expect<Equal<typeof form.data.none, any[]>>,
    Expect<Equal<typeof form.data.pairs, any[]>>,
    Expect<Equal<typeof form.data.emptyRows, Array<{ name: string }>>>,
    Expect<Equal<typeof form.data.status, Status>>,
    Expect<Equal<typeof form.data.contact, Email>>,
    Expect<Equal<typeof form.data.lines, Line[]>>,
    Expect<Equal<typeof form.data.parent, number | null>>,
    Expect<Equal<typeof form.data.agreed, boolean>>,
    Expect<Equal<typeof form.data.code, 'A' | 'B'>>,
    Expect<Equal<typeof form.data.starts, Date>>,
    Expect<Equal<typeof form.data.frozen, readonly Status[]>>,
    Expect<Equal<typeof form.data.frozenLines, readonly Line[]>>,
    Expect<Equal<typeof form.data.colour, Colour>>,
    Expect<Equal<typeof form.data.anything, any>>,
    Expect<Equal<typeof form.data.seeded, any[]>>,
    Expect<Equal<typeof form.data.seededRows, Array<{ name: string; qty: number }>>>,
    Expect<Equal<typeof form.data.declared, any>>,
    Expect<Equal<typeof form.data.id, Id>>,
    Expect<Equal<typeof form.data.path, Path>>,
    Expect<Equal<typeof form.data.declaredRows, any[]>>,
    Expect<Equal<typeof form.data.amounts, any[]>>,
    Expect<Equal<typeof form.data.maybe, any[]>>,
    Expect<Equal<typeof form.data.optional, readonly [string, number?]>>,
    Expect<Equal<typeof form.data.address, { readonly city: 'Leeds' }>>,
    Expect<Equal<typeof form.data.nested, any[]>>,
    Expect<Equal<typeof form.data.level, number>>,
    Expect<Equal<typeof form.data.colourMember, string>>,
    Expect<Equal<typeof form.data.unchosen, any>>,
    Expect<Equal<typeof form.data.chosen, string>>,
    Expect<Equal<typeof form.data.blank, any>>,
    Expect<Equal<typeof form.data.mixed, string | number>>,
    Expect<Equal<typeof form.data.either, string | number>>,
    Expect<Equal<typeof form.data.twice, string | number>>,
    Expect<Equal<typeof form.data.overlap, Overlapping>>,
    Expect<Equal<typeof form.data.overlapList, Overlapping[]>>,
    Expect<Equal<typeof form.data.emptyBrand, EmptyBrand>>,
    Expect<Equal<typeof form.data.emptyBrandSelect, EmptyBrand>>,
    Expect<Equal<typeof form.data.flag, Flag>>,
    Expect<Equal<typeof form.data.editName, string>>,
    Expect<Equal<typeof form.data.editPrice, number>>,
    Expect<Equal<typeof form.data.editSupplier, any>>,
    Expect<Equal<typeof form.data.emptyOnText, any[]>>,
    Expect<Equal<typeof form.data.statuses, Status[]>>,
    Expect<Equal<typeof form.data.grid, Array<number[] | string[]>>>,
    Expect<Equal<typeof form.data.gaps, any[]>>,
    Expect<Equal<typeof form.data.selfLiteral, string>>,
];

// ——— the writes the issue reported now compile
form.data.email = 'someone@example.com';
form.data.remember = true;
form.data.count = 5;
form.data.nickname = 'Ada';
form.data.rows.push({ name: 'Widget', qty: 2 });
form.data.roles.push('owner');
form.data.due = null;
form.data.seeded[0].product_id = 5;
form.data.seededRows.push({ name: 'Second', qty: 2 });
form.data.colour = Colour.Blue;
form.data.nested[0].values.push('later');
form.data.unchosen = 5;

// ——— and a wrong write is still an error
// @ts-expect-error a string field does not take a number
form.data.email = 5;
// @ts-expect-error a boolean field does not take a string
form.data.remember = 'yes';
// @ts-expect-error a number field does not take a string
form.data.count = 'five';
// @ts-expect-error an asserted union is not widened
form.data.status = 'archived';
// @ts-expect-error a readonly array written with `as` stays readonly
form.data.frozen.push('draft');
// @ts-expect-error a branded number does not take a plain one
form.data.id = 2;
// @ts-expect-error a row needs the sub-fields' types
form.data.rows.push({ name: 1, qty: 2 });

// ——— `as const` on the list gives the same data types
const viaAsConst = defineForm([
    { key: 'name', type: 'text', default: '' },
    { key: 'age', type: 'number', default: 0 },
    { key: 'tags', type: 'checkbox-group', default: ['a'] },
] as const);
export type AsConstChecks = [
    Expect<Equal<typeof viaAsConst.form.data.name, string>>,
    Expect<Equal<typeof viaAsConst.form.data.age, number>>,
    Expect<Equal<typeof viaAsConst.form.data.tags, string[]>>,
];

// ——— the exported helper type follows the same rules
export type ViaInfer = Expect<
    Equal<
        InferFormData<readonly [{ key: 'on'; type: 'switch' }, { key: 'n'; type: 'number'; default: 3 }]>,
        { on: boolean; n: number }
    >
>;
