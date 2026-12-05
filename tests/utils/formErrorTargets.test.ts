import { describe, it, expect } from 'vitest';
import {
  resolveErrorTargets,
  humaniseErrorKey,
} from '../../resources/js/utils/formErrorTargets';
import type { FieldDefinition, FormTab } from '../../resources/js/types';

/* #194: the one rule for which field an error key belongs to. */

const pick = (targets: ReturnType<typeof resolveErrorTargets>) =>
  targets.map(({ errorKey, fieldKey, tabKey, label }) => ({ errorKey, fieldKey, tabKey, label }));

describe('resolveErrorTargets ownership', () => {
  const fields: FieldDefinition[] = [
    { key: 'name', type: 'text', label: 'Name' },
    {
      key: 'lines',
      type: 'repeater',
      label: 'Order lines',
      fields: [
        { key: 'price', type: 'currency', label: 'Price' },
        { key: 'qty', type: 'number', label: 'Quantity' },
      ],
    },
    { key: 'image_media', type: 'component', label: 'Photos' },
  ];

  it('owns an exact key', () => {
    const [target] = resolveErrorTargets({ name: ['Required.'] }, { fields });
    expect(target).toMatchObject({ fieldKey: 'name', label: 'Name', tabKey: null });
  });

  it('owns a repeater row key by dot prefix, labelled with the sub-field and line', () => {
    const targets = resolveErrorTargets(
      { 'lines.0.price': ['Must be positive.'], 'lines.2.qty': ['Too many.'], 'lines.1': ['Row invalid.'], lines: ['Need one.'] },
      { fields },
    );
    expect(pick(targets)).toEqual([
      { errorKey: 'lines.0.price', fieldKey: 'lines', tabKey: null, label: 'Price (line 1)' },
      { errorKey: 'lines.2.qty', fieldKey: 'lines', tabKey: null, label: 'Quantity (line 3)' },
      { errorKey: 'lines.1', fieldKey: 'lines', tabKey: null, label: 'Order lines (line 2)' },
      { errorKey: 'lines', fieldKey: 'lines', tabKey: null, label: 'Order lines' },
    ]);
  });

  describe('rowLabel', () => {
    const named: FieldDefinition[] = [
      {
        key: 'lines',
        type: 'repeater',
        label: 'Order lines',
        rowLabel: (row, index) => (row.name ? `${row.name} #${index}` : undefined),
        fields: [{ key: 'price', type: 'currency', label: 'Price' }],
      },
    ];
    const model = { lines: [{ name: 'Peroni' }, { name: 'Chaucer Ale' }, { name: '' }] };

    it('replaces "<label> (line N)" with the row name, for a sub-field key and a row key', () => {
      const targets = resolveErrorTargets(
        { 'lines.1.price': ['Must be positive.'], 'lines.0': ['Row invalid.'] },
        { fields: named, model },
      );
      expect(targets.map((target) => target.label)).toEqual(['Chaucer Ale #1', 'Peroni #0']);
      expect(targets[0].lines).toEqual(['Chaucer Ale #1: Must be positive.']);
      expect(targets[0].fieldKey).toBe('lines');
    });

    it('falls back to "<label> (line N)" when it names nothing, or the row is missing', () => {
      const targets = resolveErrorTargets(
        { 'lines.2.price': ['Bad.'], 'lines.7.price': ['Worse.'] },
        { fields: named, model },
      );
      expect(targets.map((target) => target.label)).toEqual(['Price (line 3)', 'Price (line 8)']);
    });

    it('falls back when it throws', () => {
      const throwing: FieldDefinition[] = [
        { ...named[0], rowLabel: (row) => row.missing.name },
      ];
      const [target] = resolveErrorTargets({ 'lines.0.price': ['Bad.'] }, { fields: throwing, model });
      expect(target.label).toBe('Price (line 1)');
    });

    it('leaves the field\'s own key and a non-row key alone', () => {
      const targets = resolveErrorTargets(
        { lines: ['Need one.'], 'lines.extra': ['Odd.'] },
        { fields: named, model },
      );
      expect(targets.map((target) => target.label)).toEqual(['Order lines', 'Order lines']);
    });
  });

  it('labels an unknown sub-field with the repeater label and line', () => {
    const [target] = resolveErrorTargets({ 'lines.4.colour': ['Bad.'] }, { fields });
    expect(target.label).toBe('Order lines (line 5)');
  });

  it('owns a media-map key by prefix, labelled with the field', () => {
    const [target] = resolveErrorTargets(
      { 'image_media.9b1f0c2e-1d2a-4c55-8f00-2b3c4d5e6f70': ['Too large.'] },
      { fields },
    );
    expect(target).toMatchObject({ fieldKey: 'image_media', label: 'Photos' });
  });

  it('prefers an errorKeys pattern over an exact and a prefix match', () => {
    const withClaim: FieldDefinition[] = [
      { key: 'summary', type: 'text', label: 'Summary', errorKeys: ['lines.*', 'name'] },
      ...fields,
    ];
    const targets = resolveErrorTargets(
      { name: ['Required.'], 'lines.0': ['Bad row.'], 'lines.0.price': ['Bad price.'] },
      { fields: withClaim },
    );
    const owners = Object.fromEntries(targets.map((t) => [t.errorKey, t.fieldKey]));
    expect(owners).toEqual({
      name: 'summary',
      'lines.0': 'summary',
      // `*` is one segment: lines.*.* is not claimed, so the repeater owns it.
      'lines.0.price': 'lines',
    });
  });

  it('matches * against exactly one segment', () => {
    const claim: FieldDefinition[] = [
      { key: 'editor', type: 'component', label: 'Editor', errorKeys: ['blocks.*.body'] },
    ];
    const targets = resolveErrorTargets(
      { 'blocks.3.body': ['a'], 'blocks.body': ['b'], 'blocks.3.4.body': ['c'], blocks: ['d'] },
      { fields: claim },
    );
    const owners = Object.fromEntries(targets.map((t) => [t.errorKey, t.fieldKey]));
    expect(owners).toEqual({
      'blocks.3.body': 'editor',
      'blocks.body': null,
      'blocks.3.4.body': null,
      blocks: null,
    });
  });

  it('picks the longest owning prefix', () => {
    const nested: FieldDefinition[] = [
      { key: 'address', type: 'component', label: 'Address' },
      { key: 'address.postcode', type: 'text', label: 'Postcode' },
    ];
    const [target] = resolveErrorTargets({ 'address.postcode.format': ['Bad.'] }, { fields: nested });
    expect(target.fieldKey).toBe('address.postcode');
  });

  it('does not treat a shared stem as a prefix (name vs name_extra)', () => {
    const [target] = resolveErrorTargets({ name_extra: ['Bad.'] }, { fields });
    expect(target.fieldKey).toBeNull();
  });

  it('lets a hidden field fall through: hidden claim → exact owner; hidden owner → unowned', () => {
    const fieldsWithHiddenClaim: FieldDefinition[] = [
      { key: 'summary', type: 'text', label: 'Summary', errorKeys: ['name'], when: false },
      { key: 'name', type: 'text', label: 'Name' },
      { key: 'secret', type: 'text', label: 'Secret', when: (model) => model.showSecret === true },
    ];
    const targets = resolveErrorTargets(
      { name: ['Required.'], secret: ['Required.'] },
      { fields: fieldsWithHiddenClaim, model: { showSecret: false } },
    );
    expect(pick(targets)).toEqual([
      { errorKey: 'name', fieldKey: 'name', tabKey: null, label: 'Name' },
      { errorKey: 'secret', fieldKey: null, tabKey: null, label: 'Secret' },
    ]);
  });

  it('uses injected visibility and labels instead of the defaults', () => {
    const targets = resolveErrorTargets(
      { name: ['Required.'], 'lines.0.price': ['Bad.'] },
      {
        fields,
        isFieldVisible: (field) => field.key !== 'lines',
        resolveLabel: (field) => `<${field.key}>`,
      },
    );
    expect(pick(targets)).toEqual([
      { errorKey: 'name', fieldKey: 'name', tabKey: null, label: '<name>' },
      { errorKey: 'lines.0.price', fieldKey: null, tabKey: null, label: 'Lines price (line 1)' },
    ]);
  });

  it('resolves a function label against the model', () => {
    const [target] = resolveErrorTargets(
      { total: ['Bad.'] },
      {
        fields: [{ key: 'total', type: 'currency', label: (model) => `Total (${model.currency})` }],
        model: { currency: 'GBP' },
      },
    );
    expect(target.label).toBe('Total (GBP)');
  });
});

describe('resolveErrorTargets tabs and ordering', () => {
  const fields: FieldDefinition[] = [
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'sku', type: 'text', label: 'SKU' },
    { key: 'price', type: 'currency', label: 'Price' },
    { key: 'notes', type: 'textarea', label: 'Notes' },
    { key: 'orphan', type: 'text', label: 'Orphan' },
  ];
  const tabs: FormTab[] = [
    { key: 'general', label: 'General', fieldKeys: ['sku', 'name'] },
    { key: 'pricing', label: 'Pricing', fieldKeys: ['price'], when: (model) => model.priced !== false },
    { key: 'extra', label: 'Extra', fieldKeys: ['notes', 'custom_block'] },
  ];

  it('orders by tab, then position in the tab, unowned last', () => {
    const errors = {
      zzz_unknown: ['Bad.'],
      notes: ['Too long.'],
      price: ['Required.'],
      name: ['Required.'],
      sku: ['Taken.'],
    };
    expect(resolveErrorTargets(errors, { fields, tabs }).map((t) => [t.errorKey, t.tabKey])).toEqual([
      ['sku', 'general'],
      ['name', 'general'],
      ['price', 'pricing'],
      ['notes', 'extra'],
      ['zzz_unknown', null],
    ]);
  });

  it('orders a flat form by field order, then server order within a field', () => {
    const errors = { notes: ['a'], 'name.first': ['b'], name: ['c'], sku: ['d'] };
    expect(resolveErrorTargets(errors, { fields }).map((t) => t.errorKey)).toEqual([
      'name.first',
      'name',
      'sku',
      'notes',
    ]);
  });

  it('never assigns a field on a hidden tab', () => {
    const [target] = resolveErrorTargets({ price: ['Required.'] }, { fields, tabs, model: { priced: false } });
    expect(target).toMatchObject({ fieldKey: null, tabKey: null });
  });

  it('never assigns a field on no tab of a tabbed form', () => {
    const [target] = resolveErrorTargets({ orphan: ['Bad.'] }, { fields, tabs });
    expect(target.fieldKey).toBeNull();
  });

  it('lets a tab key with no field definition own its key', () => {
    const [target] = resolveErrorTargets({ 'custom_block.0': ['Bad.'] }, { fields, tabs });
    expect(target).toMatchObject({ fieldKey: 'custom_block', tabKey: 'extra', label: 'Custom block (line 1)' });
  });

  it('never assigns a hidden field on a visible tab', () => {
    const hiddenSku = fields.map((field) => (field.key === 'sku' ? { ...field, when: false } : field));
    const [target] = resolveErrorTargets({ sku: ['Taken.'] }, { fields: hiddenSku, tabs });
    expect(target).toMatchObject({ fieldKey: null, tabKey: null });
  });

  it('uses an injected tab predicate', () => {
    const [target] = resolveErrorTargets(
      { name: ['Required.'] },
      { fields, tabs, isTabVisible: (tab) => tab.key !== 'general' },
    );
    expect(target.fieldKey).toBeNull();
  });
});

describe('resolveErrorTargets display lines', () => {
  const fields: FieldDefinition[] = [
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'email', type: 'email', label: 'Email address' },
    { key: 'lines', type: 'repeater', label: 'Lines', fields: [{ key: 'price', type: 'currency', label: 'Price' }] },
  ];

  it('omits the label when the message already names the field', () => {
    const [target] = resolveErrorTargets({ name: ['The name field is required.'] }, { fields });
    expect(target.lines).toEqual(['The name field is required.']);
  });

  it('adds the label when the message does not name the field', () => {
    const [target] = resolveErrorTargets({ email: ['This is not valid.'] }, { fields });
    expect(target.lines).toEqual(['Email address: This is not valid.']);
  });

  it('keeps the label when the message carries a raw key', () => {
    const targets = resolveErrorTargets(
      { name: ['The name_display field is required.'], 'lines.0.price': ['The lines.0.price must be a number.'] },
      { fields },
    );
    expect(targets.map((t) => t.lines[0])).toEqual([
      'Name: The name_display field is required.',
      'Price (line 1): The lines.0.price must be a number.',
    ]);
  });

  it('keeps the label on every row that shares a message', () => {
    const targets = resolveErrorTargets(
      { 'lines.0.price': ['The price is required.'], 'lines.1.price': ['The price is required.'] },
      { fields },
    );
    expect(targets.map((t) => t.lines[0])).toEqual([
      'Price (line 1): The price is required.',
      'Price (line 2): The price is required.',
    ]);
  });

  it('keeps the label on a shared message even when it names both fields', () => {
    const message = 'The display name must differ from the name.';
    const targets = resolveErrorTargets(
      { name: [message], display_name: [message] },
      { fields: [...fields, { key: 'display_name', type: 'text', label: 'Display name' }] },
    );
    expect(targets.map((t) => t.lines[0])).toEqual([`Name: ${message}`, `Display name: ${message}`]);
  });

  it('humanises an unowned key, and drops it from a message that names it', () => {
    const [target] = resolveErrorTargets(
      { delivery_date: ['The delivery date must be a weekday.'] },
      { fields },
    );
    expect(target).toMatchObject({ fieldKey: null, label: 'Delivery date', lines: ['The delivery date must be a weekday.'] });
  });

  it('keeps one line per message, and skips keys with no messages', () => {
    const targets = resolveErrorTargets({ name: ['Too short.', 'Has digits.'], email: [] }, { fields });
    expect(targets).toHaveLength(1);
    expect(targets[0].lines).toEqual(['Name: Too short.', 'Name: Has digits.']);
  });

  it('returns nothing for no errors', () => {
    expect(resolveErrorTargets({}, { fields })).toEqual([]);
    expect(resolveErrorTargets(null, { fields })).toEqual([]);
  });
});

describe('humaniseErrorKey', () => {
  it.each([
    ['delivery_date', 'Delivery date'],
    ['deliveryDate', 'Delivery date'],
    ['lines.0.unit_price', 'Lines unit price (line 1)'],
    ['name', 'Name'],
    // A trailing id names the record, not the thing: drop it.
    ['supplier_id', 'Supplier'],
    ['supplierId', 'Supplier'],
    ['supplierID', 'Supplier'],
    ['lines.0.product_id', 'Lines product (line 1)'],
    ['lines.0.id', 'Lines ID (line 1)'],
    ['id', 'ID'],
    ['ID', 'ID'],
    // Words that merely end in "id" are left alone.
    ['paid', 'Paid'],
    ['is_valid', 'Is valid'],
    ['fluid_ounces', 'Fluid ounces'],
    ['amount_paid', 'Amount paid'],
    // Only a TRAILING id goes.
    ['id_number', 'ID number'],
  ])('%s → %s', (key, label) => {
    expect(humaniseErrorKey(key)).toBe(label);
  });
});

describe('resolveErrorTargets nested labels (review finding 3)', () => {
  const fields: FieldDefinition[] = [
    {
      key: 'lines',
      type: 'repeater',
      label: 'Order lines',
      fields: [
        {
          key: 'price',
          type: 'currency',
          // DXRepeater resolves a sub-field's label against its ROW.
          label: (row) => `${row.currency.toUpperCase()} price`,
        },
      ],
    },
  ];

  it('resolves a repeater sub-field label against its row, not the form', () => {
    const [first, second] = resolveErrorTargets(
      { 'lines.0.price': ['Bad.'], 'lines.1.price': ['Bad too.'] },
      {
        fields,
        model: { currency: 'form-level', lines: [{ currency: 'gbp' }, { currency: 'eur' }] },
      },
    );
    expect(first.label).toBe('GBP price (line 1)');
    expect(second.label).toBe('EUR price (line 2)');
  });

  it('passes the row to a custom resolveLabel for a sub-field', () => {
    const seen: unknown[] = [];
    resolveErrorTargets(
      { 'lines.1.price': ['Bad.'] },
      {
        fields,
        model: { lines: [{ currency: 'gbp' }, { currency: 'eur' }] },
        resolveLabel: (field, labelModel) => {
          seen.push([field.key, labelModel]);
          return field.key;
        },
      },
    );
    expect(seen).toContainEqual(['price', { currency: 'eur' }]);
  });

  it('never throws from a label function: falls back to the humanised key', () => {
    let targets: ReturnType<typeof resolveErrorTargets> = [];
    expect(() => {
      targets = resolveErrorTargets(
        { 'lines.3.price': ['Missing row.'], total: ['Bad total.'] },
        {
          fields: [
            ...fields,
            {
              key: 'total',
              type: 'currency',
              label: () => {
                throw new Error('consumer bug');
              },
            },
          ],
          model: { lines: [] },
        },
      );
    }).not.toThrow();
    expect(pick(targets)).toEqual([
      { errorKey: 'lines.3.price', fieldKey: 'lines', tabKey: null, label: 'Price (line 4)' },
      { errorKey: 'total', fieldKey: 'total', tabKey: null, label: 'Total' },
    ]);
  });
});

describe('resolveErrorTargets with failedRows (0.47.2 review)', () => {
  const MESSAGE = 'Enter a valid price.';
  const rows = () => [
    { id: 1, name: 'Alpha' },
    { id: 2, name: 'Bravo' },
    { id: 3, name: 'Charlie' },
    { id: 4, name: 'Delta' },
  ];
  /** The failure on row 2 (Charlie), captured as useForm captures it. */
  const failedOn = (lines: any[]) => ({
    'lines.2': { row: lines[2], snapshot: { ...lines[2] } },
  });
  const linesField = (extra: Partial<FieldDefinition> = {}): FieldDefinition => ({
    key: 'lines',
    type: 'repeater',
    label: 'Lines',
    fields: [{ key: 'price', type: 'text', label: 'Price' }],
    ...extra,
  } as FieldDefinition);

  it('control: a row present at its failed index keeps its key', () => {
    const lines = rows();
    const [target] = resolveErrorTargets(
      { 'lines.2.price': [MESSAGE] },
      { fields: [linesField({ softDeleteKey: 'to_delete' })], model: { lines }, failedRows: failedOn(lines) },
    );
    expect(target.focusKey).toBe('lines.2.price');
    expect(target.label).toBe('Price (line 3)');
  });

  it("a row soft-deleted through the field's softDeleteKey counts as gone", () => {
    const lines = rows();
    const failedRows = failedOn(lines);
    (lines[2] as any).to_delete = true;
    const [target] = resolveErrorTargets(
      { 'lines.2.price': [MESSAGE] },
      { fields: [linesField({ softDeleteKey: 'to_delete' })], model: { lines }, failedRows },
    );
    expect(target.focusKey).toBe('lines');
  });

  it('a flag of the same name on a field WITHOUT softDeleteKey is just data', () => {
    const lines = rows();
    const failedRows = failedOn(lines);
    (lines[2] as any).to_delete = true;
    const [target] = resolveErrorTargets(
      { 'lines.2.price': [MESSAGE] },
      { fields: [linesField()], model: { lines }, failedRows },
    );
    expect(target.focusKey).toBe('lines.2.price');
  });

  describe('"(line N)" counts the rows the user sees (#232)', () => {
    const softField = (extra: Partial<FieldDefinition> = {}) =>
      linesField({ softDeleteKey: 'to_delete', ...extra });

    it('a soft-deleted row above is not counted (with failedRows)', () => {
      const lines = rows();
      const failedRows = failedOn(lines);
      (lines[0] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [softField()], model: { lines }, failedRows },
      );
      // Charlie is the second row on screen; a click still goes to index 2.
      expect(target.label).toBe('Price (line 2)');
      expect(target.focusKey).toBe('lines.2.price');
    });

    it('a soft-deleted row above is not counted (no failedRows)', () => {
      const lines = rows();
      (lines[0] as any).to_delete = true;
      (lines[1] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [softField()], model: { lines } },
      );
      expect(target.label).toBe('Price (line 1)');
    });

    it('a soft-deleted row BELOW changes nothing', () => {
      const lines = rows();
      (lines[3] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [softField()], model: { lines } },
      );
      expect(target.label).toBe('Price (line 3)');
    });

    it('without softDeleteKey a flag of that name above is still counted', () => {
      const lines = rows();
      (lines[0] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [linesField()], model: { lines } },
      );
      expect(target.label).toBe('Price (line 3)');
    });

    /** The failure on row 2 as useForm captures it, with the rows as they were. */
    const failedWithSiblings = (lines: any[]) => ({
      'lines.2': {
        row: lines[2],
        snapshot: { ...lines[2] },
        siblings: lines.map((row) => ({ ...row })),
      },
    });

    it('a row that is gone keeps the line it failed on: a row above deleted AFTER the failure is still counted', () => {
      const lines = rows();
      const failedRows = failedWithSiblings(lines);
      // Charlie failed on line 3. Then Alpha and Charlie were both removed.
      (lines[0] as any).to_delete = true;
      (lines[2] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [softField()], model: { lines }, failedRows },
      );
      expect(target.focusKey).toBe('lines');
      expect(target.label).toBe('Price (line 3)');
    });

    it('a row that is gone: a row above deleted BEFORE the failure is not counted', () => {
      const lines = rows();
      (lines[0] as any).to_delete = true;
      const failedRows = failedWithSiblings(lines);
      // Charlie failed on line 2 (Alpha was already hidden), then was spliced out.
      lines.splice(2, 1);
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [softField()], model: { lines }, failedRows },
      );
      expect(target.focusKey).toBe('lines');
      expect(target.label).toBe('Price (line 2)');
    });

    it('a row that is not an object is never read as soft-deleted', () => {
      const [target] = resolveErrorTargets(
        { 'tags.2': [MESSAGE] },
        {
          fields: [{ key: 'tags', type: 'repeater', label: 'Tags', softDeleteKey: 'length' } as FieldDefinition],
          model: { tags: ['a', 'b', 'c'] },
        },
      );
      expect(target.label).toBe('Tags (line 3)');
    });

    it('rowLabel gets the same on-screen position', () => {
      const lines = rows();
      (lines[0] as any).to_delete = true;
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        {
          fields: [softField({ rowLabel: (_row: any, index: number) => `Row ${index + 1}` })],
          model: { lines },
        },
      );
      expect(target.label).toBe('Row 2');
    });
  });

  describe('rowLabel gets the index "(line N)" would count', () => {
    const byIndex = linesField({ rowLabel: (_row: any, index: number) => `Row ${index + 1}` });

    it('the current index while the row is present (row 0 removed: Charlie is row 2)', () => {
      const lines = rows();
      const failedRows = failedOn(lines);
      lines.splice(0, 1);
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [byIndex], model: { lines }, failedRows },
      );
      expect(target.focusKey).toBe('lines.1.price');
      expect(target.label).toBe('Row 2');
    });

    it('the failed index once the row is gone', () => {
      const lines = rows();
      const failedRows = failedOn(lines);
      lines.splice(2, 1);
      const [target] = resolveErrorTargets(
        { 'lines.2.price': [MESSAGE] },
        { fields: [byIndex], model: { lines }, failedRows },
      );
      expect(target.focusKey).toBe('lines');
      expect(target.label).toBe('Row 3');
    });
  });
});
