/**
 * #220: DXCurrencyInput refuses more decimal places than `decimals` allows,
 * AS THEY ARE TYPED. Typing "5.005" at 2 decimals used to store 501 pence
 * (or 5.005 pounds, shown as "5.01" on blur) with no message. Now the
 * keystroke or paste is undone (the text goes back to the last accepted
 * text), nothing is emitted, and a polite live message says why. So the
 * text on screen always equals the model: there is no refused value for a
 * save, a reset or a hidden tab to trip over.
 */
import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import { h, ref } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXCurrencyInput from '../../resources/js/components/extended/DXCurrencyInput.vue';
import DXField from '../../resources/js/components/extended/DXField.vue';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import { useForm } from '../../resources/js/composables/useForm';
import type { FieldDefinition } from '../../resources/js/types';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
/** The message is filled a frame after its live region mounts. */
const settle = async () => {
  await flush();
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  await flush();
};

function mount(props: Record<string, unknown> = {}, initial: number | null = null) {
  const model = ref<number | null>(initial);
  const emitted: Array<number | null> = [];
  const screen = render({
    render: () =>
      h(BApp, {}, () =>
        h(DXCurrencyInput, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: number | null) => {
            emitted.push(value);
            model.value = value;
          },
          ...props,
        }),
      ),
  });
  const input = () => screen.container.querySelector('input') as HTMLInputElement;
  const message = () =>
    screen.container.querySelector('.dx-currency-input__message') as HTMLElement | null;
  return { screen, model, emitted, input, message };
}

/** Replaces the whole text in one input event, as a paste does. */
async function paste(input: HTMLInputElement, text: string) {
  await userEvent.fill(input, text);
  await settle();
}

/** The refusal as the eye and a screen reader get it. */
function expectRefusal(input: HTMLInputElement, message: HTMLElement | null, text: string) {
  expect(message).not.toBeNull();
  expect(message!.textContent!.trim()).toBe(text);
  expect(message!.getAttribute('aria-live')).toBe('polite');
  expect(getComputedStyle(message!).display).not.toBe('none');
  expect(message!.id).not.toBe('');
  expect((input.getAttribute('aria-describedby') ?? '').split(/\s+/)).toContain(message!.id);
}

function expectNoMessage(input: HTMLInputElement, message: HTMLElement | null) {
  expect(message?.textContent?.trim() ?? '').toBe('');
  if (message) {
    expect((input.getAttribute('aria-describedby') ?? '').split(/\s+/)).not.toContain(message.id);
  }
}

describe('DXCurrencyInput refuses extra decimal places as typed (#220)', () => {
  it('pasting 5.005 at 2 decimals keeps the text 5.00, the model unchanged, and says why', async () => {
    const { model, emitted, input, message } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');

    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
    expect(emitted).toEqual([]);
    expectRefusal(input(), message(), 'Use no more than 2 decimal places.');
    // The value itself is valid: no invalid state, nothing for a native
    // submit (or a hidden tab) to block on.
    expect(input().getAttribute('aria-invalid')).not.toBe('true');
    expect(input().classList.contains('is-invalid')).toBe(false);
    expect(input().validity.customError).toBe(false);
  });

  it('typing the third decimal key by key undoes just that key', async () => {
    const { model, input, message } = mount({}, null);
    await flush();
    input().focus();
    await userEvent.type(input(), '5.005');
    await settle();

    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
    expectRefusal(input(), message(), 'Use no more than 2 decimal places.');
  });

  it('in minorUnits mode 5.005 no longer stores 501 pence', async () => {
    const { model, input, message } = mount({ minorUnits: true }, 500);
    await flush();
    await paste(input(), '5.009');

    expect(model.value).toBe(500);
    expect(input().value).toBe('5.00');
    expect(message()).not.toBeNull();
  });

  it.each([
    ['5.00', 5],
    ['5.5', 5.5],
    ['5', 5],
    ['5.000', 5], // trailing zeros round nothing
    ['0.01', 0.01],
  ])('accepts %s', async (text, expected) => {
    const { model, input, message } = mount({}, 1);
    await flush();
    await paste(input(), text);
    expect(model.value).toBe(expected);
    expect(input().value).toBe(text);
    expectNoMessage(input(), message());
  });

  it('the next accepted input clears the message', async () => {
    const { model, input, message } = mount({ minorUnits: true }, 500);
    await flush();
    await paste(input(), '5.005');
    expect(message()!.textContent!.trim()).not.toBe('');

    await paste(input(), '5.01');
    expect(model.value).toBe(501);
    expectNoMessage(input(), message());
  });

  it('blur keeps the message (no layout change); the next focus clears it', async () => {
    const { model, input, message } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');
    input().blur();
    await settle();

    expectRefusal(input(), message(), 'Use no more than 2 decimal places.');
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);

    input().focus();
    await settle();
    expectNoMessage(input(), message());
  });

  it('a reset to the same value after a refusal leaves text and model agreeing', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');
    input().blur();
    model.value = 5; // what form.reset() does when the model never moved
    await settle();

    expect(input().value).toBe('5.00');
    expect(input().validity.valid).toBe(true);
  });

  it('an outside model change clears the message, even while focused', async () => {
    const { model, input, message } = mount({}, 5);
    await flush();
    input().focus();
    await paste(input(), '5.005');
    expect(message()!.textContent!.trim()).not.toBe('');
    model.value = 8;
    await settle();
    expectNoMessage(input(), message());
    expect(input().value).toBe('8.00');
  });

  it('decimals: 0 refuses any fraction, and says so', async () => {
    const { model, input, message } = mount({ decimals: 0 }, 500);
    await flush();
    await paste(input(), '500.5');
    expect(model.value).toBe(500);
    expect(input().value).toBe('500');
    expectRefusal(input(), message(), 'Use a whole number.');

    await paste(input(), '501');
    expect(model.value).toBe(501);
    expectNoMessage(input(), message());
  });

  it('decimals: 0 in minorUnits mode refuses a fraction too', async () => {
    const { model, input } = mount({ decimals: 0, minorUnits: true }, 500);
    await flush();
    await paste(input(), '500.5');
    expect(model.value).toBe(500);
    expect(input().value).toBe('500');
  });

  it('decimals: 1 uses the singular', async () => {
    const { input, message } = mount({ decimals: 1 }, 5);
    await flush();
    await paste(input(), '5.25');
    expectRefusal(input(), message(), 'Use no more than 1 decimal place.');
  });

  it('decimals: 3 allows three places and refuses four', async () => {
    const { model, input, message } = mount({ decimals: 3, minorUnits: true }, 0);
    await flush();
    await paste(input(), '2.675');
    expect(model.value).toBe(2675);
    expectNoMessage(input(), message());
    await paste(input(), '2.6751');
    expect(model.value).toBe(2675);
    expect(input().value).toBe('2.675');
    expectRefusal(input(), message(), 'Use no more than 3 decimal places.');
  });

  it('refuses negative amounts with too many places, and accepts valid ones', async () => {
    const { model, input } = mount({ minorUnits: true }, 0);
    await flush();
    await paste(input(), '-5.01');
    expect(model.value).toBe(-501);
    await paste(input(), '-5.015');
    expect(model.value).toBe(-501);
    expect(input().value).toBe('-5.01');
  });

  it('refuses an exponent that hides extra places (5e-3)', async () => {
    const { model, input } = mount({ minorUnits: true }, 100);
    await flush();
    await paste(input(), '5e-3');
    expect(model.value).toBe(100);
    expect(input().value).toBe('1.00');
  });

  it('keeps a consumer aria-describedby, in either spelling, alongside its own', async () => {
    const kebab = mount({ 'aria-describedby': 'price-help' }, 5);
    await flush();
    expect(kebab.input().getAttribute('aria-describedby')).toBe('price-help');
    await paste(kebab.input(), '5.005');
    expect(kebab.input().getAttribute('aria-describedby')!.split(/\s+/)).toEqual([
      'price-help',
      kebab.message()!.id,
    ]);

    const camel = mount({ ariaDescribedby: 'price-help' }, 5);
    await flush();
    expect(camel.input().getAttribute('aria-describedby')).toBe('price-help');
    await paste(camel.input(), '5.005');
    expect(camel.input().getAttribute('aria-describedby')!.split(/\s+/)).toEqual([
      'price-help',
      camel.message()!.id,
    ]);
    // The camelCase key is not forwarded as a stray attribute of its own.
    expect(camel.input().hasAttribute('ariadescribedby')).toBe(false);
  });

  it('a field never refused renders no message element', async () => {
    const { input, message } = mount({}, 5);
    await flush();
    await paste(input(), '6.5');
    expect(message()).toBeNull();
  });

  it('does not touch a programmatic value with extra places (only typing is checked)', async () => {
    const { model, emitted, input, message } = mount({}, 5.255);
    await flush();
    // Displayed as before #220 (toFixed padding), not refused or rewritten.
    expect(input().value).toBe((5.255).toFixed(2));
    expect(message()).toBeNull();
    expect(model.value).toBe(5.255);
    expect(emitted).toEqual([]);
  });

  it('plaintext and disabled inputs render no message', async () => {
    const plain = mount({ plaintext: true, readonly: true }, 5.25);
    await flush();
    expect(plain.message()).toBeNull();

    const disabled = mount({ disabled: true }, 5.25);
    await flush();
    expect(disabled.message()).toBeNull();
    expect(disabled.input().disabled).toBe(true);
  });
});

describe('DXCurrencyInput minor units at 13+ digits', () => {
  it('stores 12345678901.23 as exactly 1234567890123 pence', async () => {
    const { model, input } = mount({ minorUnits: true }, null);
    await flush();
    await paste(input(), '12345678901.23');
    expect(model.value).toBe(1234567890123);
  });
});

describe('DXField / DXForm currency with too many decimal places (#220)', () => {
  const renderField = (field: FieldDefinition, data: Record<string, any>) => {
    const form = useForm(data);
    const screen = render({
      render: () => h(BApp, {}, () => h(DXField, { field, form })),
    });
    return { screen, form };
  };

  it('form data always equals the shown text, so any save path stores what is shown', async () => {
    const { screen, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price', minorUnits: true },
      { price: 500 },
    );
    await flush();
    const input = screen.container.querySelector('input')!;
    await paste(input, '5.005');

    expect(form.data.price).toBe(500);
    expect(Math.round(Number(input.value) * 100)).toBe(form.data.price);
  });

  it('shows a server error for the same field as well, under its own message', async () => {
    const { screen, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price' },
      { price: 5 },
    );
    form.setErrors({ price: ['The price is too high.'] });
    await flush();
    const input = screen.container.querySelector('input')!;
    await paste(input, '5.005');

    const messages = Array.from(
      screen.container.querySelectorAll('.dx-currency-input__message, .invalid-feedback'),
    )
      .filter((el) => getComputedStyle(el).display !== 'none' && el.textContent!.trim() !== '')
      .map((el) => el.textContent!.trim());
    expect(messages).toEqual(['Use no more than 2 decimal places.', 'The price is too high.']);
  });

  it('a DXForm submit after a refusal goes through, with the shown amount', async () => {
    const form = useForm({ price: 5 });
    let submits = 0;
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXForm, {
            form,
            fields: [{ key: 'price', type: 'currency', label: 'Price', step: 0.001 }],
            onSubmit: () => submits++,
          }),
        ),
    });
    await flush();
    const input = screen.container.querySelector('input')!;
    await paste(input, '5.005');
    screen.container.querySelector('form')!.requestSubmit();
    await flush();

    expect(submits).toBe(1);
    expect(form.data.price).toBe(5);
    expect(input.value).toBe('5.00');
  });
});

describe('DXCurrencyInput refusal: consumer attrs (#220 review)', () => {
  it.each([['lazyFormatter'], ['lazy-formatter']])(
    'a consumer %s cannot postpone the refusal to blur',
    async (key) => {
      const { model, input } = mount({ [key]: true }, 5);
      await flush();
      await paste(input(), '5.005');
      expect(input().value).toBe('5.00');
      expect(model.value).toBe(5);
    },
  );

  it("runs a consumer's own formatter first, then refuses on its result", async () => {
    const formatter = (value: string) => (value === '7' ? '7.5' : value === '3.1' ? '3.105' : value);
    const { model, input } = mount({ formatter }, 5);
    await flush();

    // The consumer's formatter still applies...
    await paste(input(), '7');
    expect(input().value).toBe('7.5');
    expect(model.value).toBe(7.5);

    // ...and its output is what the refusal judges.
    await paste(input(), '3.1');
    expect(input().value).toBe('7.5');
    expect(model.value).toBe(7.5);
  });

  it('re-emits input only for accepted input, so a listener never sees refused text', async () => {
    const seen: string[] = [];
    const { input } = mount(
      { onInput: (event: Event) => seen.push((event.target as HTMLInputElement).value) },
      5,
    );
    await flush();
    await paste(input(), '5.005');
    // Not even the restored text: the refused event is not passed on at all.
    expect(seen).toEqual([]);
    await paste(input(), '6.5');
    expect(seen).toEqual(['6.5']);
  });

  it('picks up an ariaDescribedby added after mount, without a stray attribute', async () => {
    const extra = ref<Record<string, unknown>>({});
    const model = ref<number | null>(5);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXCurrencyInput, {
            modelValue: model.value,
            'onUpdate:modelValue': (value: number | null) => (model.value = value),
            ...extra.value,
          }),
        ),
    });
    await flush();
    extra.value = { ariaDescribedby: 'later-help' };
    await flush();
    const input = screen.container.querySelector('input')!;
    expect(input.getAttribute('aria-describedby')).toBe('later-help');
    expect(input.hasAttribute('ariadescribedby')).toBe(false);
  });
});

describe('DXCurrencyInput refusal layout (#220 review)', () => {
  it("keeps one root: the message is the group's last child, and focus stays", async () => {
    const { screen, input, message } = mount({ append: 'per case' }, 5);
    await flush();
    input().focus();
    await paste(input(), '5.005');

    const group = screen.container.querySelector('.dx-currency-input')!;
    expect(message()!.parentElement).toBe(group);
    expect(group.lastElementChild).toBe(message());
    expect(group.classList.contains('has-validation')).toBe(true);
    expect(document.activeElement).toBe(input());

    // Blur changes nothing about the layout (a click below must land).
    input().blur();
    await settle();
    expect(group.classList.contains('has-validation')).toBe(true);
    expect(group.lastElementChild).toBe(message());
  });

  it('in a 3-column grid, a refusal in the first keeps the others in their cells and the corners rounded', async () => {
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:12px;width:900px' }, [
            h(DXCurrencyInput, { modelValue: 5 }),
            h(DXCurrencyInput, { modelValue: 6, append: 'each' }),
            h(DXCurrencyInput, { modelValue: 7 }),
          ]),
        ),
    });
    await flush();
    const groups = () =>
      Array.from(screen.container.querySelectorAll('.dx-currency-input')) as HTMLElement[];
    expect(groups().length).toBe(3);
    const rects = () => groups().map((el) => el.getBoundingClientRect());
    const firstInput = groups()[0].querySelector('input')!;
    const lastCell = (group: HTMLElement) =>
      Array.from(group.children)
        .filter((el) => !el.classList.contains('dx-currency-input__message'))
        .at(-1)!;
    const rightRadii = (el: Element) => {
      const style = getComputedStyle(el);
      return [style.borderTopRightRadius, style.borderBottomRightRadius];
    };
    const before = rects();
    const inputBefore = firstInput.getBoundingClientRect();
    const radiiBefore = groups().map((group) => rightRadii(lastCell(group)));
    expect(radiiBefore[0][0]).not.toBe('0px');

    await paste(firstInput, '5.005');
    const after = rects();
    const message = groups()[0].querySelector('.dx-currency-input__message')!;
    expect(message.textContent!.trim()).toBe('Use no more than 2 decimal places.');

    // The other two did not move or resize; the first kept its width.
    for (const index of [1, 2]) {
      expect(after[index].left).toBeCloseTo(before[index].left, 1);
      expect(after[index].top).toBeCloseTo(before[index].top, 1);
      expect(after[index].width).toBeCloseTo(before[index].width, 1);
    }
    expect(after[0].left).toBeCloseTo(before[0].left, 1);
    expect(after[0].width).toBeCloseTo(before[0].width, 1);
    // The amount kept its box; the message sits under it, from the group's left edge.
    const inputAfter = firstInput.getBoundingClientRect();
    expect(inputAfter.left).toBeCloseTo(inputBefore.left, 1);
    expect(inputAfter.width).toBeCloseTo(inputBefore.width, 1);
    expect(inputAfter.top).toBeCloseTo(inputBefore.top, 1);
    const messageRect = message.getBoundingClientRect();
    expect(messageRect.top).toBeGreaterThanOrEqual(inputAfter.bottom - 0.5);
    expect(messageRect.left).toBeCloseTo(after[0].left, 1);
    // The last cell's right corners are still rounded.
    expect(rightRadii(lastCell(groups()[0]))).toEqual(radiiBefore[0]);
    screen.unmount();
  });

  it("in a narrow container the long affix stays on the amount's row after a refusal", async () => {
    const model = ref<number | null>(12.5);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h('div', { style: 'width:220px' }, [
            h(DXCurrencyInput, {
              modelValue: model.value,
              'onUpdate:modelValue': (value: number | null) => (model.value = value),
              append: '10L Bag in Box',
            }),
          ]),
        ),
    });
    await flush();
    const group = screen.container.querySelector('.dx-currency-input')!;
    const input = group.querySelector('input')!;
    const unitElement = () => group.querySelectorAll('.input-group-text')[1];
    const unitBefore = unitElement().getBoundingClientRect();
    const radiusBefore = getComputedStyle(unitElement()).borderTopRightRadius;
    expect(radiusBefore).not.toBe('0px');

    await paste(input, '12.505');
    expect(group.classList.contains('has-validation')).toBe(true);
    const unitAfter = unitElement().getBoundingClientRect();
    expect(unitAfter.top).toBeCloseTo(unitBefore.top, 1);
    expect(unitAfter.left).toBeCloseTo(unitBefore.left, 1);
    expect(unitAfter.width).toBeCloseTo(unitBefore.width, 1);
    expect(unitAfter.top).toBeLessThan(input.getBoundingClientRect().bottom);
    expect(getComputedStyle(unitElement()).borderTopRightRadius).toBe(radiusBefore);
    screen.unmount();
  });
});

/** Mount with reactive props, for changes after mount. */
function mountReactive(initialProps: Record<string, unknown>, initial: number | null) {
  const props = ref<Record<string, unknown>>(initialProps);
  const model = ref<number | null>(initial);
  const emitted: Array<number | null> = [];
  const screen = render({
    render: () =>
      h(BApp, {}, () =>
        h(DXCurrencyInput, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: number | null) => {
            emitted.push(value);
            model.value = value;
          },
          ...props.value,
        }),
      ),
  });
  const input = () => screen.container.querySelector('input') as HTMLInputElement;
  const message = () =>
    screen.container.querySelector('.dx-currency-input__message') as HTMLElement | null;
  return { screen, props, model, emitted, input, message };
}

describe('DXCurrencyInput refusal: review round 3 (#220)', () => {
  it('a click on a button below the field lands after a refusal', async () => {
    let clicks = 0;
    const model = ref<number | null>(5);
    const screen = render({
      render: () =>
        h(BApp, {}, () => [
          h(DXCurrencyInput, {
            modelValue: model.value,
            'onUpdate:modelValue': (value: number | null) => (model.value = value),
          }),
          h('button', { type: 'button', class: 'below', style: 'display:block;height:24px', onClick: () => clicks++ }, 'Save'),
        ]),
    });
    await flush();
    const input = screen.container.querySelector('input')!;
    input.focus();
    await paste(input, '5.005');
    expect(screen.container.querySelector('.dx-currency-input__message')!.textContent!.trim()).not.toBe('');

    await userEvent.click(screen.container.querySelector('button.below')!);
    await settle();
    expect(clicks).toBe(1);
    expect(model.value).toBe(5);
  });

  it('an outside model change while focused replaces the text, and a later refusal restores IT', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    input().focus();
    model.value = 10;
    await settle();
    expect(input().value).toBe('10.00');

    await paste(input(), '10.005');
    expect(input().value).toBe('10.00');
    expect(model.value).toBe(10);
  });

  it("the field's own echo does not reformat typing ('5.5' stays '5.5')", async () => {
    const { model, input } = mount({}, null);
    await flush();
    input().focus();
    await userEvent.type(input(), '5.5');
    await settle();
    expect(model.value).toBe(5.5);
    expect(input().value).toBe('5.5');
  });

  it('a decimals change while focused rescales the text and the limit', async () => {
    const { props, model, input } = mountReactive({ minorUnits: true, decimals: 2 }, 500);
    await flush();
    input().focus();
    expect(input().value).toBe('5.00');
    props.value = { minorUnits: true, decimals: 0 };
    await settle();
    expect(input().value).toBe('500');

    await paste(input(), '500.5');
    expect(input().value).toBe('500');
    expect(model.value).toBe(500);
  });

  it('a lone "-" is not a clear: no emit, and a refusal after it restores the last amount', async () => {
    const { model, emitted, input, message } = mount({}, 5);
    await flush();
    input().focus();
    await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}');
    await userEvent.keyboard('-');
    await settle();
    // What Chrome reports for "-": no value, and badInput.
    expect(input().value).toBe('');
    expect(input().validity.badInput).toBe(true);
    expect(emitted).toEqual([]);
    expect(model.value).toBe(5);

    await paste(input(), '5.005');
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
    expect(message()).not.toBeNull();
  });

  it('a lone "-" left on blur goes back to the amount', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    input().focus();
    await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}');
    await userEvent.keyboard('-');
    await settle();
    input().blur();
    await settle();
    expect(input().validity.badInput).toBe(false);
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
  });

  it('"1.5e" then "-3" is transient, then refused (0.0015 has 4 places)', async () => {
    const { model, emitted, input } = mount({}, null);
    await flush();
    input().focus();
    await userEvent.type(input(), '1.5e');
    await settle();
    // Chrome: "1" → 1, "1." → 1, "1.5" → 1.5, "1.5e" → "" with badInput.
    expect(input().validity.badInput).toBe(true);
    expect(emitted).toEqual([1, 1, 1.5]);
    await userEvent.type(input(), '-3');
    await settle();
    expect(model.value).toBe(1.5);
    expect(input().value).toBe('1.5');
  });

  it('a genuine clear still emits null', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    await paste(input(), '');
    expect(model.value).toBeNull();
    expect(input().validity.badInput).toBe(false);
  });

  it('a second identical refusal in a row changes the live text, so it is re-announced', async () => {
    const { input, message } = mount({}, null);
    await flush();
    input().focus();
    await userEvent.type(input(), '5.005');
    await settle();
    const changes: string[] = [];
    const observer = new MutationObserver(() => changes.push(message()!.textContent!));
    observer.observe(message()!, { childList: true, characterData: true, subtree: true });
    await userEvent.type(input(), '7');
    await settle();
    observer.disconnect();
    expect(changes.length).toBeGreaterThan(0);
    expect(message()!.textContent!.trim()).toBe('Use no more than 2 decimal places.');
    // No collapse in between: the region never went empty.
    expect(changes.every((text) => text.trim() !== '')).toBe(true);
  });

  it('a refusal cleared before its first frame does not come back', async () => {
    const { input, message } = mount({}, 5);
    await flush();
    const element = input();
    element.focus();
    element.value = '5.005';
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.value = '5.01';
    element.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    await settle();
    expectNoMessage(element, message());
    expect(element.getAttribute('aria-describedby')).toBeNull();
  });

  it.each([
    ['no trailing cells', 0],
    ['one trailing cell', 1],
    ['five trailing cells', 5],
  ])('the message spans the whole group with %s', async (_name, count) => {
    const model = ref<number | null>(5);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h('div', { style: 'width:700px' }, [
            h(
              DXCurrencyInput,
              {
                modelValue: model.value,
                'onUpdate:modelValue': (value: number | null) => (model.value = value),
              },
              count === 0
                ? undefined
                : {
                    append: () =>
                      Array.from({ length: count }, (_, index) =>
                        h('span', { class: 'input-group-text' }, `u${index}`),
                      ),
                  },
            ),
          ]),
        ),
    });
    await flush();
    const group = screen.container.querySelector('.dx-currency-input')!;
    await paste(group.querySelector('input')!, '5.005');
    const message = group.querySelector('.dx-currency-input__message')!;
    const groupRect = group.getBoundingClientRect();
    const messageRect = message.getBoundingClientRect();
    expect(messageRect.left).toBeCloseTo(groupRect.left, 1);
    expect(messageRect.width).toBeCloseTo(groupRect.width, 1);
    // Every trailing cell is still on the amount's row.
    const inputRect = group.querySelector('input')!.getBoundingClientRect();
    for (const cell of Array.from(group.querySelectorAll('.input-group-text'))) {
      expect(cell.getBoundingClientRect().top).toBeCloseTo(inputRect.top, 1);
    }
    screen.unmount();
  });
});
