import { afterEach, describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import DXField from '../../resources/js/components/extended/DXField.vue';
import DXTable from '../../resources/js/components/extended/DXTable.vue';
import { useForm } from '../../resources/js/composables/useForm';
import type { FieldDefinition, FormTab } from '../../resources/js/types';

// #233: the `model` a DXForm slot receives is a copy of the form data (merged
// with `context`), so a write through it never reached the form: the control
// could look changed while the save posted the old value. Slots now get
// `setField(key, value)` to write any field, and the copy is read-only at its
// top level, so a write through it warns in development.

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const fields: FieldDefinition[] = [
  { key: 'frequency', type: 'text', label: 'Frequency' },
  { key: 'unit', type: 'text', label: 'Unit' },
  { key: 'password', type: 'password', label: 'Password' },
  { key: 'summary', span: true } as FieldDefinition,
];

const makeForm = () =>
  useForm({
    frequency: 'daily',
    unit: 'kg',
    password: '',
    summary: '',
    tags: ['a'] as string[],
    address: { city: 'Leeds' },
  });

/** A slot that keeps its latest props, so a test can call what it was given. */
function capturingSlot() {
  const captured: { props: Record<string, any> | null } = { props: null };
  const slot = (slotProps: Record<string, any>) => {
    captured.props = slotProps;
    return h('div', { class: 'captured-slot' }, 'slot');
  };
  return { captured, slot };
}

const readonlyWarnings = (spy: ReturnType<typeof vi.spyOn>): string[] =>
  spy.mock.calls
    .map((call) => call.map(String).join(' '))
    .filter((message) => message.includes('target is readonly'));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DXForm slot model (#233)', () => {
  describe('setField', () => {
    const slotNames = [
      'value(frequency)',
      'span(summary)',
      'password-actions(password)',
      'field(frequency)',
      'field-before(frequency)',
      'field-after(frequency)',
    ];

    for (const slotName of slotNames) {
      it(`${slotName} can write a sibling field`, async () => {
        const form = makeForm();
        const { captured, slot } = capturingSlot();
        render(DXForm, {
          props: { form, fields, showSubmit: false },
          slots: { [slotName]: slot },
        });
        await flush();

        expect(captured.props).not.toBeNull();
        expect(typeof captured.props!.setField).toBe('function');
        captured.props!.setField('unit', 'litres');
        expect(form.data.unit).toBe('litres');
      });
    }

    const tabs: FormTab[] = [
      { key: 'main', label: 'Main', fieldKeys: ['frequency'] },
      { key: 'custom', label: 'Custom', fieldKeys: [] },
    ];
    const tabSlots: Array<[string, number]> = [
      ['tab-before(main)', 0],
      ['tab-after(main)', 0],
      ['tab-content(custom)', 1],
    ];

    for (const [slotName, activeTab] of tabSlots) {
      it(`${slotName} can write a field`, async () => {
        const form = makeForm();
        const { captured, slot } = capturingSlot();
        render(DXForm, {
          props: { form, fields, tabs, activeTab, showSubmit: false },
          slots: { [slotName]: slot },
        });
        await flush();

        expect(typeof captured.props?.setField).toBe('function');
        captured.props!.setField('unit', 'litres');
        expect(form.data.unit).toBe('litres');
      });
    }

    it('clears the written field’s error and marks it touched, and leaves the others', async () => {
      const form = makeForm();
      form.setErrors({ unit: ['Pick a unit.'], frequency: ['Required.'] });
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false, errorSummary: false },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      captured.props!.setField('unit', 'litres');
      expect(form.errors.unit).toBeUndefined();
      expect(form.touched.unit).toBe(true);
      expect(form.errors.frequency).toEqual(['Required.']);
    });

    it('writes a nested value by dot path', async () => {
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      captured.props!.setField('address.city', 'York');
      expect(form.data.address.city).toBe('York');
    });

    it('replacing an array\u2019s rows clears the errors under it; keeping them does not', async () => {
      const form = useForm({ frequency: '', lines: [{ price: 1 }, { price: 2 }] });
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: {
          form,
          fields: [{ key: 'frequency', type: 'text' }] as FieldDefinition[],
          showSubmit: false,
          errorSummary: false,
        },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      // The same rows in the same order: a per-row error still names its row.
      form.setErrors({ 'lines.1.price': ['Too low.'] });
      captured.props!.setField('lines', [...form.data.lines]);
      expect(form.errors['lines.1.price']).toEqual(['Too low.']);

      // A row removed: the error would now sit under the wrong row.
      captured.props!.setField('lines', form.data.lines.slice(1));
      expect(form.errors['lines.1.price']).toBeUndefined();
      expect(form.data.lines.length).toBe(1);
    });

    it('an array changed in place and written back clears the errors under it', async () => {
      const form = useForm({ frequency: '', lines: [{ price: 1 }, { price: 2 }, { price: 3 }] });
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: {
          form,
          fields: [{ key: 'frequency', type: 'text' }] as FieldDefinition[],
          showSubmit: false,
          errorSummary: false,
        },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      // The rows were already changed before setField saw them, so there is
      // nothing to compare against: the same array coming back is taken as
      // changed.
      form.setErrors({ 'lines.1.price': ['Too low.'] });
      captured.props!.model.lines.splice(0, 1);
      captured.props!.setField('lines', captured.props!.model.lines);
      expect(form.data.lines.length).toBe(2);
      expect(form.errors['lines.1.price']).toBeUndefined();
    });

    it('switch-list-item(<key>) can write a sibling field', async () => {
      const form = useForm({ allergens: ['nuts'] as string[], notes: '' });
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: {
          form,
          fields: [
            {
              key: 'allergens',
              type: 'switch-list',
              options: [{ value: 'nuts', text: 'Nuts' }],
            },
          ] as FieldDefinition[],
          showSubmit: false,
        },
        slots: { 'switch-list-item(allergens)': slot },
      });
      await flush();

      expect(typeof captured.props?.setField).toBe('function');
      captured.props!.setField('notes', 'traces');
      expect(form.data.notes).toBe('traces');
    });

    it('refuses a key that would write to the prototype', async () => {
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      const prototypeBefore = Object.getPrototypeOf(form.data);
      captured.props!.setField('__proto__', { polluted: true });
      expect(Object.getPrototypeOf(form.data)).toBe(prototypeBefore);
      expect((form.data as any).polluted).toBeUndefined();
      // Positive control: an ordinary key is still written.
      captured.props!.setField('unit', 'litres');
      expect(form.data.unit).toBe('litres');
    });

    it('a standalone DXField hands its value slot setField too', async () => {
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXField, {
        props: { form, field: fields[0] },
        slots: { value: slot },
      });
      await flush();

      captured.props!.setField('unit', 'litres');
      expect(form.data.unit).toBe('litres');
    });
  });

  describe('model is for reading', () => {
    it('a write through model warns and leaves the form data alone', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      // Positive control: reading works and no warning has been raised yet.
      expect(captured.props!.model.unit).toBe('kg');
      expect(readonlyWarnings(warn)).toEqual([]);

      captured.props!.model.unit = 'litres';

      expect(form.data.unit).toBe('kg');
      expect(readonlyWarnings(warn).length).toBe(1);
      expect(readonlyWarnings(warn)[0]).toContain('unit');
    });

    it('still reads live values, including context', async () => {
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false, context: { supplier: 'Acme' } },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      expect(captured.props!.model.supplier).toBe('Acme');
      form.data.unit = 'litres';
      await flush();
      expect(captured.props!.model.unit).toBe('litres');
    });

    it('a change made inside a nested array or object still reaches the form', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const form = makeForm();
      const { captured, slot } = capturingSlot();
      render(DXForm, {
        props: { form, fields, showSubmit: false },
        slots: { 'value(frequency)': slot },
      });
      await flush();

      captured.props!.model.tags.push('b');
      captured.props!.model.address.city = 'York';

      expect(form.data.tags).toEqual(['a', 'b']);
      expect(form.data.address.city).toBe('York');
      expect(readonlyWarnings(warn)).toEqual([]);
    });
  });

  describe('DXTable edit modal', () => {
    const rows = [{ id: 1, frequency: 'daily', unit: 'kg' }];
    const tableFields = [{ key: 'frequency', label: 'Frequency' }];
    const editFields = [
      { key: 'frequency', type: 'text', label: 'Frequency' },
      { key: 'password', type: 'password', label: 'Password' },
      { key: 'summary', span: true },
      { key: 'unit', type: 'text', label: 'Unit' },
    ];
    // `unit` is on the second tab; bvn renders every pane, so its input
    // is in the DOM (hidden) when read.
    const editTabs = [
      { key: 'main', label: 'Main', fieldKeys: ['frequency', 'password', 'summary'] },
      { key: 'other', label: 'Other', fieldKeys: ['unit'] },
    ];

    const modalSlots: Array<[string, Record<string, any>]> = [
      ['edit-value(frequency)', {}],
      ['edit-span(summary)', {}],
      ['edit-password-actions(password)', {}],
      ['tab-before(main)', { editTabs }],
      ['tab-after(main)', { editTabs }],
      ['tab-content(main)', { editTabs: [{ key: 'main', label: 'Main', fieldKeys: [] }, editTabs[1]] }],
    ];

    for (const [slotName, extraProps] of modalSlots) {
      it(`${slotName} can write a sibling field`, async () => {
        const { captured, slot } = capturingSlot();
        const screen = render({
          render: () =>
            h(BApp, {}, () =>
              h(
                DXTable,
                { items: rows, fields: tableFields, editFields, ...extraProps },
                { [slotName]: slot },
              ),
            ),
        });
        await flush();
        (screen.container.querySelector('tbody tr') as HTMLElement).click();
        await flush();
        await flush();

        expect(typeof captured.props?.setField).toBe('function');
        captured.props!.setField('unit', 'litres');
        await flush();

        const unitInput = Array.from(
          document.querySelectorAll<HTMLInputElement>('.modal input'),
        ).find((input) => input.value === 'litres');
        expect(unitInput).toBeTruthy();
      });
    }
  });
});
