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
    Expect<Equal<typeof form.data.pairs, Array<{ id: number; label: string }>>>,
    Expect<Equal<typeof form.data.emptyRows, Array<{ name: string }>>>,
    Expect<Equal<typeof form.data.status, Status>>,
    Expect<Equal<typeof form.data.contact, Email>>,
    Expect<Equal<typeof form.data.lines, Line[]>>,
    Expect<Equal<typeof form.data.parent, number | null>>,
    Expect<Equal<typeof form.data.agreed, boolean>>,
    Expect<Equal<typeof form.data.code, 'A' | 'B'>>,
    Expect<Equal<typeof form.data.starts, Date>>,
];

// ——— the writes the issue reported now compile
form.data.email = 'someone@example.com';
form.data.remember = true;
form.data.count = 5;
form.data.nickname = 'Ada';
form.data.rows.push({ name: 'Widget', qty: 2 });
form.data.roles.push('owner');
form.data.due = null;

// ——— and a wrong write is still an error
// @ts-expect-error a string field does not take a number
form.data.email = 5;
// @ts-expect-error a boolean field does not take a string
form.data.remember = 'yes';
// @ts-expect-error a number field does not take a string
form.data.count = 'five';
// @ts-expect-error an asserted union is not widened
form.data.status = 'archived';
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
