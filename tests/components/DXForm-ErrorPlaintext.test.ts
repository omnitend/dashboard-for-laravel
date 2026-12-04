/**
 * #260: a plaintext number, percentage, currency or affixed field renders its
 * value as static text, so it has no control for an error-summary click to
 * focus. The focus request waits about a second for an editable control
 * (one that renders late, or is disabled until its data loads); a field
 * showing static text has none and never will, so its labelled group takes
 * focus at once rather than after that wait.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import { h, ref } from 'vue';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import { useForm } from '../../resources/js/composables/useForm';
import type { FieldDefinition } from '../../resources/js/types';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  for (let i = 0; i < 6; i += 1) await flush();
};

const invalid = (errors: Record<string, string[]>) => () =>
  new Response(JSON.stringify({ message: 'The given data was invalid.', errors }), {
    status: 422,
    headers: { 'Content-Type': 'application/json' },
  });

function summaryRow(root: Element, text: string): HTMLButtonElement {
  const row = Array.from(
    root.querySelectorAll<HTMLButtonElement>('.dx-form-error-summary__target'),
  ).find((button) => button.textContent?.includes(text));
  expect(row, `summary row containing "${text}"`).toBeTruthy();
  return row!;
}

/** Milliseconds until `predicate` holds, polled per frame; Infinity after `limit`. */
async function msUntil(predicate: () => boolean, limit = 2000): Promise<number> {
  const start = performance.now();
  while (performance.now() - start < limit) {
    if (predicate()) return performance.now() - start;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  return Infinity;
}

describe('DXForm: an error on a plaintext field (#260)', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['number', { key: 'covers', type: 'number', label: 'Covers', plaintext: true }],
    ['percentage', { key: 'covers', type: 'percentage', label: 'Covers', plaintext: true }],
    ['currency', { key: 'covers', type: 'currency', label: 'Covers', plaintext: true }],
    ['affixed number', { key: 'covers', type: 'number', label: 'Covers', append: 'seats', plaintext: true }],
  ] as Array<[string, FieldDefinition]>)('%s: its group takes focus at once', async (_name, plaintextField) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => invalid({ covers: ['Too many covers.'] })());
    const form = useForm({ name: 'Ada', covers: 120 });
    const screen = render(DXForm, {
      props: { form, fields: [{ key: 'name', type: 'text', label: 'Name' }, plaintextField] },
    });
    await settle();
    await expect(form.post('/api/bookings')).rejects.toBeTruthy();
    await settle();
    await wait(100);

    const group = screen.container.querySelector<HTMLElement>('[data-dx-field-key="covers"]')!;
    expect(group.querySelector('.dx-field-affix-plaintext')).not.toBeNull();
    expect(group.querySelector('input')).toBeNull();

    await userEvent.click(summaryRow(screen.container, 'Too many covers.'));
    const elapsed = await msUntil(() => document.activeElement === group);
    expect(elapsed, `focused the field group, not ${document.activeElement?.tagName}`).toBeLessThan(300);
    // Focusable for this focus only: the Tab order is unchanged afterwards.
    expect(group.getAttribute('tabindex')).toBe('-1');
    screen.container.querySelector<HTMLInputElement>('input')!.focus();
    expect(group.hasAttribute('tabindex')).toBe(false);
  });

  it('positive control: an editable field still focuses its input', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => invalid({ covers: ['Too many covers.'] })());
    const form = useForm({ covers: 120 });
    const screen = render(DXForm, {
      props: { form, fields: [{ key: 'covers', type: 'number', label: 'Covers' }] },
    });
    await settle();
    await expect(form.post('/api/bookings')).rejects.toBeTruthy();
    await settle();
    await wait(100);
    await userEvent.click(summaryRow(screen.container, 'Too many covers.'));
    const input = screen.container.querySelector<HTMLInputElement>('[data-dx-field-key="covers"] input')!;
    expect(await msUntil(() => document.activeElement === input)).toBeLessThan(300);
  });

  // A consumer's slot is not DXField's own static value, even when it shows
  // the same plaintext class: it keeps the wait for a control and the
  // fallback to anything focusable.
  async function failWithSlot(slot: () => unknown) {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => invalid({ supplier: ['Pick a supplier.'] })());
    const form = useForm({ supplier: 'Acme' });
    const screen = render(DXForm, {
      props: { form, fields: [{ key: 'supplier', type: 'text', label: 'Supplier', plaintext: true }] },
      slots: { 'value(supplier)': slot },
    });
    await settle();
    await expect(form.post('/api/bookings')).rejects.toBeTruthy();
    await settle();
    await wait(100);
    return screen;
  }

  it('a value slot with a plaintext preview and a picker button keeps the wait and the fallback', async () => {
    const screen = await failWithSlot(() => [
      h('div', { class: 'form-control-plaintext dx-field-affix-plaintext' }, 'Acme'),
      h('button', { type: 'button', class: 'pick' }, 'Change'),
    ]);
    const field = screen.container.querySelector<HTMLElement>('[data-dx-field-key="supplier"]')!;
    expect(field.hasAttribute('data-dx-static-value')).toBe(false);
    await userEvent.click(summaryRow(screen.container, 'Pick a supplier.'));
    // Not the at-once shortcut: the group never takes focus early.
    expect(await msUntil(() => document.activeElement === field, 300)).toBe(Infinity);
    // The fallback after the wait is the first focusable in the field, as it
    // always was: bvn's `<legend tabindex="-1">`, which precedes the button.
    const legend = field.querySelector('legend')!;
    expect(await msUntil(() => document.activeElement === legend, 2500)).toBeLessThan(2500);
  });

  it('a value slot whose control mounts after a preview focuses that control', async () => {
    const showInput = ref(false);
    const screen = await failWithSlot(() =>
      showInput.value
        ? h('input', { class: 'form-control late-input', value: 'Acme' })
        : h('div', { class: 'form-control-plaintext dx-field-affix-plaintext' }, 'Acme'),
    );
    await userEvent.click(summaryRow(screen.container, 'Pick a supplier.'));
    setTimeout(() => {
      showInput.value = true;
    }, 300);
    const isLateInputFocused = () =>
      document.activeElement !== null && document.activeElement.classList.contains('late-input');
    expect(await msUntil(isLateInputFocused, 2000)).toBeLessThan(2000);
  });

  it('a plaintext field with an info button still takes focus at once, on its group', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => invalid({ covers: ['Too many covers.'] })());
    const form = useForm({ covers: 120 });
    const screen = render(DXForm, {
      props: { form, fields: [{ key: 'covers', type: 'number', label: 'Covers', info: 'Seats per sitting', plaintext: true }] },
    });
    await settle();
    await expect(form.post('/api/bookings')).rejects.toBeTruthy();
    await settle();
    await wait(100);
    const group = screen.container.querySelector<HTMLElement>('[data-dx-field-key="covers"]')!;
    expect(group.hasAttribute('data-dx-static-value')).toBe(true);
    await userEvent.click(summaryRow(screen.container, 'Too many covers.'));
    expect(await msUntil(() => document.activeElement === group)).toBeLessThan(300);
  });
});
