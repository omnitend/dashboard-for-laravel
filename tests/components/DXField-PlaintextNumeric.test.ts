/**
 * A plaintext percentage or currency is one line of text (#260): "20%",
 * "£12.50", "£12.50 per kg", through the same element as a plaintext field
 * with `append`/`prepend` ("120 minutes", DXFieldAffixGroup), not a
 * borderless input beside grey input-group cells. Editable, readonly and
 * disabled fields keep their markup (pinned by the snapshot in
 * DXField-AffixMarkupUnchanged.test.ts and by the switch tests below).
 * The styles under test come from the BUILT dist/style.css: rebuild first.
 */
import { afterEach, describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { page, userEvent } from 'vitest/browser';
import { createSSRApp, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { BApp } from 'bootstrap-vue-next';
import DXField from '../../resources/js/components/extended/DXField.vue';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import DXTable from '../../resources/js/components/extended/DXTable.vue';
import DXCurrencyInput from '../../resources/js/components/extended/DXCurrencyInput.vue';
import { useForm } from '../../resources/js/composables/useForm';
import type { FieldDefinition } from '../../resources/js/types';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settled = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => {
  while (mounted.length > 0) mounted.pop()!.unmount();
});

function renderField(field: FieldDefinition, data: Record<string, any>) {
  const form = useForm(data);
  const screen = render({
    render: () => h(BApp, {}, () => h(DXField, { field, form })),
  });
  mounted.push(screen);
  return { screen, form, root: screen.container };
}

/** The plaintext element's text, asserting there is exactly one and no input. */
async function plaintextOf(field: FieldDefinition, data: Record<string, any>): Promise<string> {
  const { root } = renderField(field, data);
  await flush();
  const texts = root.querySelectorAll('.form-control-plaintext');
  expect(texts).toHaveLength(1);
  expect(texts[0]!.classList.contains('dx-field-affix-plaintext')).toBe(true);
  expect(root.querySelector('input'), 'no plaintext <input>').toBeNull();
  expect(root.querySelector('.input-group'), 'no input group').toBeNull();
  return texts[0]!.textContent ?? '';
}

describe('a plaintext percentage is one line of text', () => {
  it('shows the value with the sign against it', async () => {
    expect(await plaintextOf({ key: 'rate', type: 'percentage', label: 'Rate', plaintext: true }, { rate: 20 })).toBe('20%');
  });

  it('shows an asFraction model as the 0–100 value the input shows', async () => {
    expect(
      await plaintextOf({ key: 'rate', type: 'percentage', label: 'Rate', asFraction: true, plaintext: true }, { rate: 0.125 }),
    ).toBe('12.5%');
    // 0.07 * 100 is 7.000000000000001 in floating point: rounded as the input rounds it.
    expect(
      await plaintextOf({ key: 'rate', type: 'percentage', label: 'Rate', asFraction: true, plaintext: true }, { rate: 0.07 }),
    ).toBe('7%');
  });

  it('puts a custom append in place of "%", spaced as a word unit', async () => {
    expect(
      await plaintextOf({ key: 'rate', type: 'percentage', label: 'Rate', append: 'pts', plaintext: true }, { rate: 20 }),
    ).toBe('20 pts');
  });

  it('shows a zero, which is a value', async () => {
    expect(await plaintextOf({ key: 'rate', type: 'percentage', label: 'Rate', plaintext: true }, { rate: 0 })).toBe('0%');
  });
});

describe('a plaintext currency is one line of text', () => {
  const price = (extra: Partial<FieldDefinition> = {}): FieldDefinition =>
    ({ key: 'price', type: 'currency', label: 'Price', plaintext: true, ...extra }) as FieldDefinition;

  it('pads to 2 decimals by default, symbol against the amount', async () => {
    expect(await plaintextOf(price(), { price: 12.5 })).toBe('£12.50');
  });

  it('pads to the field decimals: 0 and 3', async () => {
    expect(await plaintextOf(price({ decimals: 0 }), { price: 1200 })).toBe('£1200');
    expect(await plaintextOf(price({ decimals: 3, currencySymbol: '$' }), { price: 1.5 })).toBe('$1.500');
  });

  it('scales a minorUnits model to major units', async () => {
    expect(await plaintextOf(price({ minorUnits: true }), { price: 1250 })).toBe('£12.50');
    expect(await plaintextOf(price({ minorUnits: true, decimals: 0 }), { price: 1250 })).toBe('£1250');
  });

  it('adds the append unit after a space', async () => {
    expect(await plaintextOf(price({ append: 'per kg' }), { price: 12.5 })).toBe('£12.50 per kg');
    expect(await plaintextOf(price({ append: () => 'each' }), { price: 3 })).toBe('£3.00 each');
  });

  it('puts a minus sign before the symbol, and spaces a letter symbol', async () => {
    expect(await plaintextOf(price(), { price: -5 })).toBe('-£5.00');
    expect(await plaintextOf(price({ currencySymbol: 'CHF' }), { price: 12.5 })).toBe('CHF 12.50');
  });

  it('uses tabular figures', async () => {
    const { root } = renderField(price(), { price: 12.5 });
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(getComputedStyle(text).fontVariantNumeric).toContain('tabular-nums');
    expect(getComputedStyle(text).fontFamily).toContain('DX Figures');
  });
});

describe('a plaintext number is one line of text', () => {
  const notice = (extra: Partial<FieldDefinition> = {}): FieldDefinition =>
    ({ key: 'notice', type: 'number', label: 'Online notice', plaintext: true, ...extra }) as FieldDefinition;

  it('shows the value alone', async () => {
    expect(await plaintextOf(notice(), { notice: 120 })).toBe('120');
    expect(await plaintextOf(notice(), { notice: -2.5 })).toBe('-2.5');
    expect(await plaintextOf(notice(), { notice: 0 })).toBe('0');
  });

  it('shows nothing for an empty value', async () => {
    for (const empty of [null, undefined, '']) {
      expect(await plaintextOf(notice(), { notice: empty })).toBe('');
    }
  });
});

describe('plaintext numbers and percentages use tabular figures, like currency', () => {
  it.each([
    ['number', { key: 'value', type: 'number', label: 'Value', plaintext: true }],
    ['number with append', { key: 'value', type: 'number', label: 'Value', append: 'minutes', plaintext: true }],
    ['percentage', { key: 'value', type: 'percentage', label: 'Value', plaintext: true }],
  ] as Array<[string, FieldDefinition]>)('%s', async (_name, field) => {
    const { root } = renderField(field, { value: 20 });
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(text.classList.contains('dx-tabular')).toBe(true);
    expect(getComputedStyle(text).fontVariantNumeric).toContain('tabular-nums');
    expect(getComputedStyle(text).fontFamily).toContain('DX Figures');
  });

  it('an editable affixed number keeps its input group with no tabular class', async () => {
    const { root } = renderField({ key: 'value', type: 'number', label: 'Value', append: 'minutes' }, { value: 20 });
    await flush();
    expect(root.querySelector('.dx-tabular')).toBeNull();
    expect(root.querySelector('.input-group.dx-field-affix')?.getAttribute('class')).toBe('input-group dx-field-affix');
  });
});

describe('a plaintext prepend: a prefix symbol sits against the value, anything else is spaced', () => {
  it.each([
    ['£', 120, '£120'],
    ['£', -5, '-£5'],
    ['CHF', 120, 'CHF 120'],
    ['CHF', -5, 'CHF -5'],
    ['approx', 120, 'approx 120'],
    ['approx.', 5, 'approx. 5'],
    ['No.', 42, 'No. 42'],
    ['approx', -5, 'approx -5'],
    ['every', 2, 'every 2'],
    ['~', 3, '~3'],
    ['Temp °', 5, 'Temp ° 5'],
    ['Qty +', 5, 'Qty + 5'],
  ] as Array<[string, number, string]>)('number, prepend %s, value %s: "%s"', async (prepend, value, expected) => {
    expect(
      await plaintextOf({ key: 'value', type: 'number', label: 'Value', prepend, plaintext: true }, { value }),
    ).toBe(expected);
  });

  it.each([
    ['@', 'ada', '@ada'],
    ['Tel:', '0123', 'Tel: 0123'],
    // Text is never treated as a number: its minus stays where it is.
    ['#', '-12', '#-12'],
    ['£', '-5', '£-5'],
  ])('text, prepend %s, value %s: "%s"', async (prepend, value, expected) => {
    expect(
      await plaintextOf({ key: 'handle', type: 'text', label: 'Handle', prepend, plaintext: true }, { handle: value }),
    ).toBe(expected);
  });

  it('a currency symbol with a trailing space reads like the trimmed one', async () => {
    const price = (currencySymbol: string): FieldDefinition =>
      ({ key: 'price', type: 'currency', label: 'Price', currencySymbol, plaintext: true }) as FieldDefinition;
    expect(await plaintextOf(price('CHF '), { price: -5 })).toBe('CHF -5.00');
    expect(await plaintextOf(price('CHF'), { price: -5 })).toBe('CHF -5.00');
  });
});

describe('a plaintext number or percentage shows only what its input could hold', () => {
  /** What an <input type="number"> shows for this model: the reference. */
  const inputShows = (model: unknown) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.value = String(model);
    return input.value;
  };

  it.each(['abc', NaN, Infinity, -Infinity, ' 5 ', '1,5', '1e309', '-1e9999'])('number model %j', async (model) => {
    expect(inputShows(model)).toBe('');
    expect(
      await plaintextOf({ key: 'value', type: 'number', label: 'Value', append: 'units', plaintext: true } as FieldDefinition, { value: model }),
    ).toBe('');
  });

  it.each(['abc', NaN, Infinity, ' 5 '])('percentage model %j shows no "%" on its own', async (model) => {
    expect(
      await plaintextOf({ key: 'value', type: 'percentage', label: 'Value', plaintext: true } as FieldDefinition, { value: model }),
    ).toBe('');
    // asFraction scales what Number() can read, as the editable input does:
    // " 5 " is 5, shown as 500 there, so only the unreadable ones are empty.
    if (model !== ' 5 ') {
      expect(
        await plaintextOf({ key: 'value', type: 'percentage', label: 'Value', asFraction: true, plaintext: true } as FieldDefinition, { value: model }),
      ).toBe('');
    }
  });

  it('asFraction agrees with the editable input for a padded numeric string', async () => {
    const field = { key: 'value', type: 'percentage', label: 'Value', asFraction: true } as FieldDefinition;
    const { root } = renderField(field, { value: ' 0.5 ' });
    await flush();
    const shownByInput = (root.querySelector('input') as HTMLInputElement).value;
    expect(shownByInput).toBe('50');
    expect(await plaintextOf({ ...field, plaintext: true } as FieldDefinition, { value: ' 0.5 ' })).toBe(`${shownByInput}%`);
  });

  it('a numeric string the input can hold is shown as given', async () => {
    expect(inputShows('42')).toBe('42');
    expect(await plaintextOf({ key: 'value', type: 'number', label: 'Value', plaintext: true } as FieldDefinition, { value: '42' })).toBe('42');
  });
});

describe('attributes passed for the control reach the plaintext text', () => {
  const inputProps = {
    class: 'text-end consumer',
    id: 'value-text',
    'data-test': 'value',
    title: 'The value',
    lang: 'fr',
    dir: 'ltr',
    'aria-describedby': 'consumer-help',
    'aria-label': 'Value, read only',
    step: 5,
    placeholder: 'Type here',
    min: 0,
  };

  it.each(['number', 'percentage', 'currency'] as const)('%s', async (type) => {
    const { root } = renderField(
      { key: 'value', type, label: 'Value', plaintext: true, inputProps } as FieldDefinition,
      { value: 20 },
    );
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(text.classList.contains('text-end')).toBe(true);
    expect(text.classList.contains('consumer')).toBe(true);
    expect(text.classList.contains('dx-tabular')).toBe(true);
    expect(text.id).toBe('value-text');
    for (const [name, value] of [
      ['data-test', 'value'],
      ['title', 'The value'],
      ['lang', 'fr'],
      ['dir', 'ltr'],
      ['aria-describedby', 'consumer-help'],
      ['aria-label', 'Value, read only'],
    ]) {
      expect(text.getAttribute(name!), `${type} ${name}`).toBe(value);
    }
    for (const name of ['step', 'placeholder', 'min', 'type', 'readonly', 'plaintext']) {
      expect(text.hasAttribute(name), `${type} ${name}`).toBe(false);
    }
  });

  it.each(['number', 'percentage', 'currency'] as const)('%s: a widget role, tabindex and control-state ARIA do not reach the text', async (type) => {
    const { root } = renderField(
      {
        key: 'value',
        type,
        label: 'Value',
        plaintext: true,
        inputProps: { role: 'spinbutton', tabindex: 0, 'aria-valuenow': 20, 'aria-required': 'true', 'aria-invalid': 'true', 'aria-label': 'Kept' },
      } as FieldDefinition,
      { value: 20 },
    );
    await flush();
    const text = root.querySelector<HTMLElement>('.dx-field-affix-plaintext')!;
    for (const name of ['role', 'tabindex', 'aria-valuenow', 'aria-required', 'aria-invalid']) {
      expect(text.hasAttribute(name), `${type} ${name}`).toBe(false);
    }
    expect(text.getAttribute('aria-label')).toBe('Kept');
    // Positive control: the reading notices a focusable element.
    text.focus();
    expect(document.activeElement).not.toBe(text);
  });

  it.each(['number', 'currency'] as const)('%s: a camelCase ariaDescribedby is written as aria-describedby, client and server', async (type) => {
    const field = { key: 'value', type, label: 'Value', plaintext: true, inputProps: { ariaDescribedby: 'consumer-help' } } as FieldDefinition;
    const { root } = renderField(field, { value: 20 });
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(text.getAttribute('aria-describedby')).toBe('consumer-help');
    expect(text.hasAttribute('ariadescribedby')).toBe(false);

    const serverHtml = await renderToString(
      createSSRApp({ render: () => h(BApp, {}, () => h(DXField, { field, form: useForm({ value: 20 }) })) }),
    );
    const serverText = /<div[^>]*dx-field-affix-plaintext[^>]*>/.exec(serverHtml)?.[0] ?? '';
    expect(serverText, serverHtml).toContain('aria-describedby="consumer-help"');
    expect(serverText).not.toContain('ariadescribedby');
  });

  it.each(['number', 'percentage', 'currency'] as const)('inputProps: { plaintext: true } on a %s renders the text too', async (type) => {
    const { root } = renderField(
      { key: 'value', type, label: 'Value', inputProps: { plaintext: true } } as FieldDefinition,
      { value: 20 },
    );
    await flush();
    expect(root.querySelector('input')).toBeNull();
    expect(root.querySelector('.dx-field-affix-plaintext')).not.toBeNull();
  });
});

describe('an empty plaintext percentage or currency', () => {
  it.each([
    ['percentage', { key: 'value', type: 'percentage', label: 'Value', plaintext: true }],
    ['currency', { key: 'value', type: 'currency', label: 'Value', plaintext: true }],
    ['currency with append', { key: 'value', type: 'currency', label: 'Value', append: 'per kg', plaintext: true }],
  ] as Array<[string, FieldDefinition]>)('%s shows nothing, not a unit on its own', async (_name, field) => {
    for (const empty of [null, undefined, '']) {
      expect(await plaintextOf(field, { value: empty })).toBe('');
    }
  });

  it('keeps the height of a line, as a filled value has', async () => {
    const { root: filled } = renderField({ key: 'value', type: 'currency', label: 'Value', plaintext: true }, { value: 3 });
    const { root: empty } = renderField({ key: 'value', type: 'currency', label: 'Value', plaintext: true }, { value: null });
    await flush();
    const filledHeight = filled.querySelector('.dx-field-affix-plaintext')!.getBoundingClientRect().height;
    const emptyHeight = empty.querySelector('.dx-field-affix-plaintext')!.getBoundingClientRect().height;
    expect(filledHeight).toBeGreaterThan(20);
    expect(emptyHeight).toBe(filledHeight);
  });
});

describe('the label of a plaintext percentage or currency', () => {
  it.each([
    ['percentage', { key: 'rate', type: 'percentage', label: 'Rate', plaintext: true }],
    ['currency', { key: 'rate', type: 'currency', label: 'Rate', plaintext: true }],
    // The 0.49.0 affixed plaintext: the same association.
    ['number with append', { key: 'rate', type: 'number', label: 'Rate', append: 'minutes', plaintext: true }],
  ] as Array<[string, FieldDefinition]>)('%s: names the field group, pointing at nothing missing', async (_name, field) => {
    const { root } = renderField(field, { rate: 20 });
    await flush();
    // No input registers with the form group, so bvn renders the label as
    // the fieldset's <legend>, which names the group holding the text.
    const fieldset = root.querySelector('fieldset')!;
    const legend = fieldset.querySelector(':scope > legend');
    expect(legend?.textContent?.trim()).toBe('Rate');
    expect(root.querySelector('label[for]')).toBeNull();
  });
});

describe('a plaintext field that becomes editable and back (plaintext as a function)', () => {
  it('currency: the input comes back padded, with its own markup, and edits', async () => {
    const { root, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price', plaintext: (model: any) => model.locked === true },
      { price: 3.8, locked: true },
    );
    await flush();
    expect(root.querySelector('.dx-field-affix-plaintext')?.textContent).toBe('£3.80');

    form.data.locked = false;
    await flush();
    expect(root.querySelector('.dx-field-affix-plaintext')).toBeNull();
    const group = root.querySelector('.input-group.dx-currency-input')!;
    expect(group.classList.contains('has-validation')).toBe(false);
    const input = group.querySelector('input')!;
    expect(input.value).toBe('3.80');
    expect(input.readOnly).toBe(false);
    expect(input.classList.contains('form-control')).toBe(true);

    // Type, and lock again while the input still has focus (no blur fires
    // when it is unmounted).
    await userEvent.fill(input, '5.5');
    expect(form.data.price).toBe(5.5);
    expect(document.activeElement).toBe(input);
    form.data.locked = true;
    await flush();
    expect(root.querySelector('.dx-field-affix-plaintext')?.textContent).toBe('£5.50');

    // Unlocked again: the fresh input shows the padded value, not the
    // unpadded text typed before.
    form.data.locked = false;
    await flush();
    expect((root.querySelector('input') as HTMLInputElement).value).toBe('5.50');
  });

  it('currency: the padding comes back even when no blur fires on unmount', async () => {
    // Chrome fires `blur` on a focused element it removes, which resyncs the
    // text on its own; not every browser does. Synthetic focus and input
    // events (no real focus, so nothing for Chrome to blur) stand in for
    // them: the switch itself must resync.
    const { root, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price', plaintext: (model: any) => model.locked === true },
      { price: 3.8, locked: false },
    );
    await flush();
    const input = root.querySelector('input')!;
    input.dispatchEvent(new Event('focus'));
    input.value = '5.5';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
    expect(form.data.price).toBe(5.5);

    form.data.locked = true;
    await flush();
    form.data.locked = false;
    await flush();
    expect((root.querySelector('input') as HTMLInputElement).value).toBe('5.50');
  });

  it('currency: a refusal message is gone when the field comes back', async () => {
    const { root, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price', plaintext: (model: any) => model.locked === true },
      { price: 3.8, locked: false },
    );
    await flush();
    const input = root.querySelector('input')!;
    await userEvent.fill(input, '3.805');
    await wait(50);
    expect(root.querySelector('.dx-currency-input__message')).not.toBeNull();

    form.data.locked = true;
    await flush();
    expect(root.querySelector('.dx-currency-input__message')).toBeNull();
    form.data.locked = false;
    await flush();
    expect(root.querySelector('.dx-currency-input__message')).toBeNull();
    expect(root.querySelector('.dx-currency-input')!.classList.contains('has-validation')).toBe(false);
    expect((root.querySelector('input') as HTMLInputElement).value).toBe('3.80');
  });

  it('percentage: the editable input group with its "%" cell comes back', async () => {
    const { root, form } = renderField(
      { key: 'rate', type: 'percentage', label: 'Rate', plaintext: (model: any) => model.locked === true },
      { rate: 20, locked: true },
    );
    await flush();
    expect(root.querySelector('.dx-field-affix-plaintext')?.textContent).toBe('20%');

    form.data.locked = false;
    await flush();
    const group = root.querySelector('.input-group')!;
    expect(group.classList.contains('dx-field-affix')).toBe(false);
    expect(group.querySelector('input')!.value).toBe('20');
    expect(group.querySelector('.input-group-text')!.textContent).toBe('%');
    await userEvent.fill(group.querySelector('input')!, '35');
    expect(form.data.rate).toBe(35);

    form.data.locked = true;
    await flush();
    expect(root.querySelector('.dx-field-affix-plaintext')?.textContent).toBe('35%');
  });

  it('readonly and disabled keep the input', async () => {
    for (const state of [{ readonly: true }, { disabled: true }]) {
      for (const type of ['percentage', 'currency'] as const) {
        const { root } = renderField({ key: 'value', type, label: 'Value', ...state } as FieldDefinition, { value: 20 });
        await flush();
        expect(root.querySelector('input'), `${type} ${JSON.stringify(state)}`).not.toBeNull();
        expect(root.querySelector('.dx-field-affix-plaintext')).toBeNull();
      }
    }
  });
});

describe('DXCurrencyInput used on its own with plaintext', () => {
  function mountStandalone(props: Record<string, unknown>, slots?: Record<string, () => unknown>) {
    const screen = render({
      render: () => h(BApp, {}, () => h(DXCurrencyInput, props, slots as any)),
    });
    mounted.push(screen);
    return screen.container;
  }

  it('renders the text, with the consumer class, id and data attributes but no control attributes', async () => {
    const root = mountStandalone({
      modelValue: 12.5,
      plaintext: true,
      readonly: true,
      step: 5,
      class: 'consumer-price',
      id: 'price-text',
      'data-test': 'price',
      placeholder: 'ignored',
    });
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(text.textContent).toBe('£12.50');
    expect(root.querySelector('input')).toBeNull();
    expect(text.classList.contains('consumer-price')).toBe(true);
    expect(text.classList.contains('dx-currency-input')).toBe(true);
    expect(text.id).toBe('price-text');
    expect(text.getAttribute('data-test')).toBe('price');
    for (const name of ['readonly', 'step', 'placeholder', 'aria-live']) {
      expect(text.hasAttribute(name), name).toBe(false);
    }
  });

  it('puts the #append slot after the amount, in place of the prop', async () => {
    const root = mountStandalone(
      { modelValue: 3, plaintext: true, append: 'ignored' },
      { append: () => h('em', { class: 'unit' }, 'per case') },
    );
    await flush();
    const text = root.querySelector('.dx-field-affix-plaintext')!;
    expect(text.textContent).toBe('£3.00 per case');
    expect(text.querySelector('em.unit')).not.toBeNull();
  });

  it('switches to the input and back with the prop', async () => {
    const plaintext = ref(true);
    const model = ref<number | null>(7);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXCurrencyInput, {
            modelValue: model.value,
            'onUpdate:modelValue': (value: number | null) => (model.value = value),
            plaintext: plaintext.value,
          }),
        ),
    });
    mounted.push(screen);
    await flush();
    expect(screen.container.querySelector('.dx-field-affix-plaintext')?.textContent).toBe('£7.00');
    plaintext.value = false;
    await nextTick();
    await flush();
    expect((screen.container.querySelector('input') as HTMLInputElement).value).toBe('7.00');
    expect(screen.container.querySelector('.dx-field-affix-plaintext')).toBeNull();
  });
});

describe('plaintext percentage and currency rows line up with their labels', () => {
  /** The y of the text baseline at the end of `element`'s content. */
  const baseline = (element: Element) => {
    const probe = document.createElement('span');
    probe.setAttribute('style', 'display:inline-block;width:0;height:0');
    element.appendChild(probe);
    const y = probe.getBoundingClientRect().bottom;
    probe.remove();
    return y;
  };

  const mountRows = async (layout: 'horizontal' | 'vertical') => {
    await page.viewport(1200, 900);
    const screen = render(DXForm, {
      props: {
        form: useForm({ notice: 120, rate: 20, price: 12.5, perKg: 4, nothing: null }),
        showSubmit: false,
        layout,
        fields: [
          { key: 'notice', type: 'number', label: 'Online notice', append: 'minutes', plaintext: true },
          { key: 'rate', type: 'percentage', label: 'Rate', plaintext: true },
          { key: 'price', type: 'currency', label: 'Price', plaintext: true },
          { key: 'perKg', type: 'currency', label: 'Per kg', append: 'per kg', plaintext: true },
          { key: 'nothing', type: 'currency', label: 'Nothing', plaintext: true },
        ],
      },
    });
    mounted.push(screen);
    await settled();
    await document.fonts.ready;
    await settled();
    return Array.from(screen.container.querySelectorAll('[data-dx-field-key]')).map((field) => ({
      key: field.getAttribute('data-dx-field-key'),
      label: field.querySelector('.dx-field-label__text')!,
      value: field.querySelector('.form-control-plaintext')!,
    }));
  };

  it('horizontal: every value baseline is the label baseline', async () => {
    const rows = await mountRows('horizontal');
    expect(rows).toHaveLength(5);
    for (const { key, label, value } of rows) {
      // Side by side, not stacked: the instrument is reading a horizontal row.
      expect(value.getBoundingClientRect().left, key!).toBeGreaterThan(label.getBoundingClientRect().right);
      // The empty value is measured below, without a probe: one inserted
      // into it would stop it matching `:empty`.
      if (key === 'nothing') continue;
      expect(Math.abs(baseline(value) - baseline(label)), key!).toBeLessThan(0.5);
    }
  });

  it('horizontal: an empty value keeps a filled one\'s box, so its line holds its place', async () => {
    const rows = await mountRows('horizontal');
    const row = (key: string) => rows.find((candidate) => candidate.key === key)!;
    const offsetFromLabel = (key: string) =>
      row(key).value.getBoundingClientRect().top - row(key).label.getBoundingClientRect().top;
    expect(row('nothing').value.textContent).toBe('');
    expect(row('nothing').value.matches(':empty')).toBe(true);
    const filledHeight = row('price').value.getBoundingClientRect().height;
    expect(filledHeight).toBeGreaterThan(20);
    expect(Math.abs(row('nothing').value.getBoundingClientRect().height - filledHeight)).toBeLessThan(0.5);
    expect(Math.abs(offsetFromLabel('nothing') - offsetFromLabel('price'))).toBeLessThan(0.5);
  });
});

/**
 * In a vertical form, a group with no single input gets its label as a
 * `<legend>` (bvn's BFormGroup, classed `col-form-label pt-0`), which kept
 * `.col-form-label`'s 11px bottom padding where a `<label>` has an 8px
 * margin: the content of every legend row (plaintext text, radios, checkbox
 * groups, switch-list rows) sat 3px lower than an input row's, and the row
 * was 3px taller. Measured from rendered rects; horizontal rows do not move.
 */
describe('legend-labelled and label-labelled rows space alike', () => {
  const options = [
    { value: 'a', text: 'Half' },
    { value: 'b', text: 'Full' },
  ];

  /** Bottom of the first rendered line of the field's own label text. */
  const labelTextBottom = (field: Element) => {
    const text = field.querySelector('.dx-field-label__text')!;
    const range = document.createRange();
    range.selectNodeContents(text);
    return Array.from(range.getClientRects()).find((rect) => rect.height > 0)!.bottom;
  };

  const mountRows = async (layout: 'horizontal' | 'vertical') => {
    await page.viewport(1200, 1200);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXForm, {
            form: useForm({ text: 'Ada', notice: 120, price: 12.5, nothing: null, radio: 'a', checks: ['a'] }),
            showSubmit: false,
            layout,
            fields: [
              { key: 'text', type: 'text', label: 'Name' },
              { key: 'notice', type: 'number', label: 'Online notice', plaintext: true },
              { key: 'price', type: 'currency', label: 'Price', plaintext: true },
              { key: 'nothing', type: 'currency', label: 'Deposit', plaintext: true },
              { key: 'radio', type: 'radio', label: 'Portion', options },
              { key: 'checks', type: 'checkbox-group', label: 'Sizes', options },
            ],
          }),
        ),
    });
    mounted.push(screen);
    await settled();
    await document.fonts.ready;
    await settled();
    const field = (key: string) => screen.container.querySelector(`[data-dx-field-key="${key}"]`)!;
    const contentTop = (key: string, selector: string) =>
      field(key).querySelector(selector)!.getBoundingClientRect().top - labelTextBottom(field(key));
    return {
      field,
      // Each row's content top, below its label text's bottom.
      gaps: {
        text: contentTop('text', 'input'),
        notice: contentTop('notice', '.form-control-plaintext'),
        price: contentTop('price', '.form-control-plaintext'),
        nothing: contentTop('nothing', '.form-control-plaintext'),
        radio: contentTop('radio', '.form-check'),
        checks: contentTop('checks', '.form-check'),
      },
    };
  };

  it('vertical: a legend row has the label row\'s gap, and a text row its height', async () => {
    const { field, gaps } = await mountRows('vertical');
    // The instrument reads the two label kinds it means to compare.
    expect(field('text').querySelector('label.form-label')).not.toBeNull();
    expect(field('notice').querySelector(':scope > legend')).not.toBeNull();
    expect(gaps.text).toBeGreaterThan(5);
    for (const key of ['notice', 'price', 'nothing', 'radio', 'checks'] as const) {
      expect(Math.abs(gaps[key] - gaps.text), key).toBeLessThan(0.5);
    }
    const height = (key: string) => field(key).getBoundingClientRect().height;
    for (const key of ['notice', 'price', 'nothing']) {
      expect(Math.abs(height(key) - height('text')), key).toBeLessThan(0.5);
    }
  });

  it('horizontal: the legend keeps the padding that centres it on the control', async () => {
    const { field } = await mountRows('horizontal');
    for (const key of ['notice', 'price', 'radio', 'checks']) {
      const legend = field(key).querySelector('legend')!;
      expect(legend.getBoundingClientRect().left, key).toBeLessThan(
        field(key).querySelector('.form-control-plaintext, .form-check')!.getBoundingClientRect().left,
      );
      expect(getComputedStyle(legend).paddingBottom, key).toBe(
        getComputedStyle(field('text').querySelector('label')!).paddingBottom,
      );
      expect(getComputedStyle(legend).marginBottom, key).toBe('0px');
    }
  });
});

describe('a plaintext percentage or currency in DXTable\'s edit modal', () => {
  it('shows the text', async () => {
    localStorage.removeItem('dxtable-perpage-table');
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXTable, {
            items: [{ id: 1, name: 'Ale', price: 3.8, rate: 0.2 }],
            fields: [{ key: 'name', label: 'Name' }],
            editFields: [
              { key: 'name', type: 'text', label: 'Name' },
              { key: 'price', type: 'currency', label: 'Price', plaintext: true, append: 'per pint' },
              { key: 'rate', type: 'percentage', label: 'Rate', asFraction: true, plaintext: true },
            ],
            itemName: 'product',
            editUrl: '/api/products/:id',
          }),
        ),
    });
    mounted.push(screen);
    await flush();
    (screen.container.querySelector('tbody tr') as HTMLElement).click();
    await wait(60);
    const texts = Array.from(document.querySelectorAll('.modal .dx-field-affix-plaintext')).map(
      (element) => element.textContent,
    );
    expect(texts).toEqual(['£3.80 per pint', '20%']);
    expect(document.querySelectorAll('.modal input[type="number"]')).toHaveLength(0);
  });
});
