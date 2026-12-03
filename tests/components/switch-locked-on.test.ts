/**
 * A checked, disabled switch reads as ON (#245).
 *
 * Bootstrap dims every disabled `.form-check-input` to 50% opacity, so a
 * locked-ON switch (a switch-list option implied by other data, shown ticked
 * and disabled) came out as a pale track that read as OFF. theme.scss keeps a
 * checked + disabled switch at full strength in every switch style; the lock
 * is carried by the muted label. Unchecked + disabled stays dimmed.
 *
 * Reads COMPUTED styles from the BUILT dist/style.css (tests/setup.ts):
 * `npm run build:lib` first. Opacity matters here, not background colour:
 * computed `background-color` ignores opacity, so a colour check alone would
 * pass with the bug present.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DFormCheckbox from '../../resources/js/components/base/DFormCheckbox.vue';
import DXSwitch from '../../resources/js/components/extended/DXSwitch.vue';
import DXField from '../../resources/js/components/extended/DXField.vue';
import { useForm } from '../../resources/js/composables/useForm';

const themeApplied = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--dx-switch-on-bg').trim() !== '';

const mounted = async (vnode: () => unknown) => {
  const screen = render({ render: () => h(BApp, {}, () => vnode()) });
  await expect.poll(() => screen.container.querySelector('input') !== null && themeApplied()).toBe(true);
  return screen;
};

const inputOf = (container: Element) => container.querySelector('input') as HTMLInputElement;

type SwitchStyle = [string, (on: boolean, disabled: boolean) => unknown];

const styles: SwitchStyle[] = [
  ['bare .form-switch', (on, disabled) => h(DFormCheckbox, { switch: true, modelValue: on, disabled }, () => 'Visible')],
  [
    'bare .switch-neutral',
    (on, disabled) =>
      h(DFormCheckbox, { switch: true, class: 'switch-neutral', modelValue: on, disabled }, () => 'Contains alcohol'),
  ],
  ['DXSwitch', (on, disabled) => h(DXSwitch, { modelValue: on, disabled, label: 'Product is current' })],
  [
    'DXSwitch neutral',
    (on, disabled) => h(DXSwitch, { modelValue: on, disabled, onVariant: 'neutral', label: 'Contains alcohol' }),
  ],
];

describe('a checked, disabled switch keeps its ON look (#245)', () => {
  beforeEach(async () => {
    await page.viewport(1024, 768);
  });

  for (const [name, make] of styles) {
    it(`${name}: locked ON paints like ON; locked OFF is still dimmed`, async () => {
      const on = inputOf((await mounted(() => make(true, false))).container);
      const lockedOn = inputOf((await mounted(() => make(true, true))).container);
      const off = inputOf((await mounted(() => make(false, false))).container);
      const lockedOff = inputOf((await mounted(() => make(false, true))).container);

      expect(lockedOn.checked && lockedOn.disabled).toBe(true);
      expect(lockedOff.disabled && !lockedOff.checked).toBe(true);

      const onStyle = getComputedStyle(on);
      const lockedOnStyle = getComputedStyle(lockedOn);
      expect(onStyle.opacity).toBe('1');
      expect(lockedOnStyle.opacity).toBe(onStyle.opacity);
      expect(lockedOnStyle.backgroundColor).toBe(onStyle.backgroundColor);
      expect(lockedOnStyle.borderColor).toBe(onStyle.borderColor);
      expect(lockedOnStyle.backgroundImage).toBe(onStyle.backgroundImage);

      // Positive control: disabled dimming still applies to an OFF switch,
      // so the rule above is about `:checked`, not a blanket opacity reset.
      expect(getComputedStyle(off).opacity).toBe('1');
      expect(getComputedStyle(lockedOff).opacity).toBe('0.5');
    });

    it(`${name}: a locked switch's label is muted, an enabled one's is not`, async () => {
      const lockedOn = (await mounted(() => make(true, true))).container;
      const on = (await mounted(() => make(true, false))).container;
      const label = (container: Element) => container.querySelector('.form-check-label') as HTMLElement;
      expect(getComputedStyle(label(on)).opacity).toBe('1');
      expect(getComputedStyle(label(lockedOn)).opacity).toBe('0.5');
    });
  }

  const switchList = (layout: 'horizontal' | 'vertical') =>
    mounted(() => {
      const form = useForm({ allergens: [1, 2] });
      return h(
        DXField,
        {
          field: {
            key: 'allergens',
            type: 'switch-list',
            options: [
              { value: 1, text: 'Celery', disabled: true },
              { value: 2, text: 'Gluten' },
              { value: 3, text: 'Mustard', disabled: true },
            ],
          },
          form,
          layout,
        },
        {
          // Consumer content in the control column: must not be muted.
          'switch-list-item': () => h('label', { class: 'form-label consumer-note' }, 'Note'),
        },
      );
    });

  for (const mode of ['plaintext', 'readonly'] as const) {
    it(`switch-list (${mode}): labels stay at full contrast; only disabled rows are muted`, async () => {
      const { container } = await mounted(() => {
        const form = useForm({ allergens: [1] });
        return h(DXField, {
          field: {
            key: 'allergens',
            type: 'switch-list',
            [mode]: true,
            options: [{ value: 1, text: 'Celery' }, { value: 2, text: 'Gluten', disabled: true }],
          },
          form,
          layout: 'horizontal',
        });
      });
      const rows = Array.from(container.querySelectorAll('.dx-switch-list-row'));
      const optionLabel = (row: Element) =>
        Array.from(row.querySelectorAll<HTMLElement>('.form-label, .col-form-label')).find(
          (element) => !element.closest('.dx-switch-list-control'),
        )!;
      // Positive control: the switches really are locked.
      expect((rows[0].querySelector('.form-switch input') as HTMLInputElement).disabled).toBe(true);
      expect(getComputedStyle(optionLabel(rows[0])).opacity).toBe('1');
      expect(getComputedStyle(optionLabel(rows[1])).opacity).toBe('0.5');
    });
  }

  it("switch-list: a disabled control in the consumer's slot does not mute an enabled row's label", async () => {
    const { container } = await mounted(() => {
      const form = useForm({ allergens: [1] });
      return h(
        DXField,
        {
          field: { key: 'allergens', type: 'switch-list', options: [{ value: 1, text: 'Celery' }] },
          form,
          layout: 'horizontal',
        },
        {
          'switch-list-item': () =>
            h('input', { type: 'checkbox', class: 'form-check-input consumer-locked', disabled: true }),
        },
      );
    });
    const row = container.querySelector('.dx-switch-list-row')!;
    // Positive control: the slot's disabled control really is in the row.
    expect((row.querySelector('.consumer-locked') as HTMLInputElement).disabled).toBe(true);
    expect((row.querySelector('.form-switch input') as HTMLInputElement).disabled).toBe(false);
    const optionLabel = Array.from(row.querySelectorAll<HTMLElement>('.form-label, .col-form-label')).find(
      (element) => !element.closest('.dx-switch-list-control'),
    )!;
    expect(optionLabel.textContent).toContain('Celery');
    expect(getComputedStyle(optionLabel).opacity).toBe('1');
  });

  for (const layout of ['horizontal', 'vertical'] as const) {
    it(`switch-list (${layout}): a locked row's switch is full strength and its option label muted`, async () => {
      const { container } = await switchList(layout);
      const rows = Array.from(container.querySelectorAll('.dx-switch-list-row')) as HTMLElement[];
      expect(rows).toHaveLength(3);
      const [lockedOn, enabledOn, lockedOff] = rows;
      const rowInput = (row: Element) => row.querySelector('.form-switch input') as HTMLInputElement;
      const rowLabel = (row: Element) =>
        Array.from(row.querySelectorAll<HTMLElement>('.form-label, .col-form-label')).find(
          (element) => !element.closest('.dx-switch-list-control'),
        )!;

      expect(rowInput(lockedOn).checked && rowInput(lockedOn).disabled).toBe(true);
      expect(rowInput(enabledOn).checked && !rowInput(enabledOn).disabled).toBe(true);
      expect(getComputedStyle(rowInput(lockedOn)).opacity).toBe('1');
      expect(getComputedStyle(rowInput(lockedOn)).backgroundColor).toBe(
        getComputedStyle(rowInput(enabledOn)).backgroundColor,
      );
      expect(getComputedStyle(rowInput(lockedOff)).opacity).toBe('0.5');

      expect(rowLabel(lockedOn).textContent).toContain('Celery');
      expect(getComputedStyle(rowLabel(lockedOn)).opacity).toBe('0.5');
      expect(getComputedStyle(rowLabel(lockedOff)).opacity).toBe('0.5');
      // Positive control: an enabled row's label is untouched.
      expect(getComputedStyle(rowLabel(enabledOn)).opacity).toBe('1');
      // The consumer's slot content in a locked row is not muted.
      expect(getComputedStyle(lockedOn.querySelector('.consumer-note')!).opacity).toBe('1');
    });
  }
});
