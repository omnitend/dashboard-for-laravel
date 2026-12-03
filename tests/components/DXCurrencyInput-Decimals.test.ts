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

  it('blur clears the message and leaves text and model agreeing', async () => {
    const { model, input, message } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');
    input().blur();
    await settle();

    expectNoMessage(input(), message());
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
  });

  it('a reset to the same value after a refusal leaves nothing stuck', async () => {
    const { model, input, message } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');
    input().blur();
    model.value = 5; // what form.reset() does when the model never moved
    await settle();

    expect(input().value).toBe('5.00');
    expectNoMessage(input(), message());
    expect(input().validity.valid).toBe(true);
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
    const { input, message } = mount({}, 5.25);
    await flush();
    expect(input().value).toBe('5.25');
    expect(message()).toBeNull();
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
