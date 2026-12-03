/**
 * #220: DXCurrencyInput refuses more decimal places than `decimals` allows.
 * Typing "5.005" at 2 decimals used to store 501 pence (or 5.005 pounds,
 * padded to "5.01" on blur) with no message. Now the model keeps its last
 * valid value, and the field shows the theme's invalid state with a message
 * until the text is fixed.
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

function mount(props: Record<string, unknown> = {}, initial: number | null = null) {
  const model = ref<number | null>(initial);
  const errorEvents: Array<string | null> = [];
  const screen = render({
    render: () =>
      h(BApp, {}, () =>
        h(DXCurrencyInput, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: number | null) => (model.value = value),
          'onDecimals-error': (message: string | null) => errorEvents.push(message),
          ...props,
        }),
      ),
  });
  const input = () => screen.container.querySelector('input') as HTMLInputElement;
  const feedback = () => screen.container.querySelector('.invalid-feedback') as HTMLElement | null;
  return { screen, model, input, feedback, errorEvents };
}

/** Real typing: replaces the text, firing input events as a user would. */
async function typeInto(input: HTMLInputElement, text: string) {
  await userEvent.fill(input, text);
  await flush();
}

/** The invalid state as a screen reader and the eye get it. */
function expectInvalid(
  input: HTMLInputElement,
  feedback: HTMLElement | null,
  message: string,
) {
  expect(feedback).not.toBeNull();
  expect(feedback!.textContent!.trim()).toBe(message);
  expect(getComputedStyle(feedback!).display).not.toBe('none');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.classList.contains('is-invalid')).toBe(true);
  expect(feedback!.id).not.toBe('');
  expect((input.getAttribute('aria-describedby') ?? '').split(/\s+/)).toContain(feedback!.id);
  // The browser's own constraint validation agrees, so a native form submit
  // (DXForm's <form> has no `novalidate`) is blocked.
  expect(input.validity.customError).toBe(true);
  expect(input.validationMessage).toBe(message);
}

function expectValid(input: HTMLInputElement, feedback: HTMLElement | null) {
  expect(feedback).toBeNull();
  expect(input.getAttribute('aria-invalid')).not.toBe('true');
  expect(input.classList.contains('is-invalid')).toBe(false);
  expect(input.validity.customError).toBe(false);
}

describe('DXCurrencyInput refuses extra decimal places (#220)', () => {
  it('typing 5.005 at 2 decimals leaves the model unchanged and shows the message', async () => {
    const { model, input, feedback } = mount({}, 5);
    await flush();
    await typeInto(input(), '5.005');

    expect(model.value).toBe(5);
    // The typed text is left alone so the user can see what to fix.
    expect(input().value).toBe('5.005');
    expectInvalid(input(), feedback(), 'Use no more than 2 decimal places.');
  });

  it('in minorUnits mode 5.005 no longer stores 501 pence', async () => {
    const { model, input, feedback } = mount({ minorUnits: true }, 500);
    await flush();
    await typeInto(input(), '5.005');

    expect(model.value).toBe(500);
    expectInvalid(input(), feedback(), 'Use no more than 2 decimal places.');
  });

  it('keeps the last VALID value while the user types on into an invalid one', async () => {
    const { model, input } = mount({ minorUnits: true });
    await flush();
    await typeInto(input(), '5.00');
    expect(model.value).toBe(500);
    await typeInto(input(), '5.009'); // used to round to 501
    expect(model.value).toBe(500);
  });

  it.each([
    ['5.00', 5],
    ['5.5', 5.5],
    ['5', 5],
    ['5.000', 5], // trailing zeros round nothing
    ['0.01', 0.01],
  ])('accepts %s', async (text, expected) => {
    const { model, input, feedback } = mount({}, 1);
    await flush();
    await typeInto(input(), text);
    expect(model.value).toBe(expected);
    expectValid(input(), feedback());
  });

  it('clears the message when the user fixes the text, and stores the fixed value', async () => {
    const { model, input, feedback, errorEvents } = mount({ minorUnits: true }, 500);
    await flush();
    await typeInto(input(), '5.005');
    expect(feedback()).not.toBeNull();

    await typeInto(input(), '5.01');
    expect(model.value).toBe(501);
    expectValid(input(), feedback());
    expect(errorEvents).toEqual(['Use no more than 2 decimal places.', null]);
  });

  it('clearing the text clears the message and emits null', async () => {
    const { model, input, feedback } = mount({}, 5);
    await flush();
    await typeInto(input(), '5.005');
    await typeInto(input(), '');
    expect(model.value).toBeNull();
    expectValid(input(), feedback());
  });

  it('keeps the text and the message on blur instead of reverting silently', async () => {
    const { model, input, feedback } = mount({}, 5);
    await flush();
    await typeInto(input(), '5.005');
    input().blur();
    await flush();

    expect(input().value).toBe('5.005');
    expect(model.value).toBe(5);
    expectInvalid(input(), feedback(), 'Use no more than 2 decimal places.');
  });

  it('a new value from outside (a form reset) replaces the text and clears the message', async () => {
    const { model, input, feedback } = mount({}, 5);
    await flush();
    await typeInto(input(), '5.005');
    input().blur();
    await flush();

    model.value = 7;
    await flush();
    expect(input().value).toBe('7.00');
    expectValid(input(), feedback());
  });

  it('decimals: 0 refuses any fraction, and says so', async () => {
    const { model, input, feedback } = mount({ decimals: 0 }, 500);
    await flush();
    await typeInto(input(), '500.5');
    expect(model.value).toBe(500);
    expectInvalid(input(), feedback(), 'Use a whole number.');

    await typeInto(input(), '501');
    expect(model.value).toBe(501);
    expectValid(input(), feedback());
  });

  it('decimals: 0 in minorUnits mode refuses a fraction too', async () => {
    const { model, input, feedback } = mount({ decimals: 0, minorUnits: true }, 500);
    await flush();
    await typeInto(input(), '500.5');
    expect(model.value).toBe(500);
    expect(feedback()).not.toBeNull();
  });

  it('decimals: 1 uses the singular', async () => {
    const { input, feedback } = mount({ decimals: 1 }, 5);
    await flush();
    await typeInto(input(), '5.25');
    expectInvalid(input(), feedback(), 'Use no more than 1 decimal place.');
  });

  it('decimals: 3 allows three places and refuses four', async () => {
    const { model, input, feedback } = mount({ decimals: 3, minorUnits: true }, 0);
    await flush();
    await typeInto(input(), '2.675');
    expect(model.value).toBe(2675);
    expectValid(input(), feedback());
    await typeInto(input(), '2.6751');
    expect(model.value).toBe(2675);
    expectInvalid(input(), feedback(), 'Use no more than 3 decimal places.');
  });

  it('refuses negative amounts with too many places, and accepts valid ones', async () => {
    const { model, input, feedback } = mount({ minorUnits: true }, 0);
    await flush();
    await typeInto(input(), '-5.005');
    expect(model.value).toBe(0);
    expect(feedback()).not.toBeNull();

    await typeInto(input(), '-5.01');
    expect(model.value).toBe(-501);
    expectValid(input(), feedback());
  });

  it('refuses an exponent that hides extra places (5e-3)', async () => {
    const { model, input, feedback } = mount({ minorUnits: true }, 100);
    await flush();
    await typeInto(input(), '5e-3');
    expect(model.value).toBe(100);
    expect(feedback()).not.toBeNull();
  });

  it('keeps a consumer aria-describedby alongside its own', async () => {
    const { input, feedback } = mount({ 'aria-describedby': 'price-help' }, 5);
    await flush();
    expect(input().getAttribute('aria-describedby')).toBe('price-help');
    await typeInto(input(), '5.005');
    const ids = input().getAttribute('aria-describedby')!.split(/\s+/);
    expect(ids).toContain('price-help');
    expect(ids).toContain(feedback()!.id);
  });

  it('does not flag a programmatic value with extra places (only typing is checked)', async () => {
    const { input, feedback } = mount({}, 5.005);
    await flush();
    expect(feedback()).toBeNull();
    expect(input().getAttribute('aria-invalid')).not.toBe('true');
  });

  it('plaintext and disabled inputs render no message', async () => {
    const plain = mount({ plaintext: true, readonly: true }, 5.25);
    await flush();
    expect(plain.feedback()).toBeNull();
    expect(plain.input().getAttribute('aria-invalid')).not.toBe('true');

    const disabled = mount({ disabled: true }, 5.25);
    await flush();
    expect(disabled.feedback()).toBeNull();
    expect(disabled.input().disabled).toBe(true);
  });

  it('exposes the current message for a form that wants to block its own submit', async () => {
    const exposed = ref<any>(null);
    const model = ref<number | null>(5);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXCurrencyInput, {
            ref: exposed,
            modelValue: model.value,
            'onUpdate:modelValue': (value: number | null) => (model.value = value),
          }),
        ),
    });
    await flush();
    expect(exposed.value.decimalsError).toBeNull();
    await typeInto(screen.container.querySelector('input')!, '5.005');
    expect(exposed.value.decimalsError).toBe('Use no more than 2 decimal places.');
  });
});

describe('DXField currency with too many decimal places (#220)', () => {
  const renderField = (field: FieldDefinition, data: Record<string, any>) => {
    const form = useForm(data);
    const screen = render({
      render: () => h(BApp, {}, () => h(DXField, { field, form })),
    });
    return { screen, form };
  };

  it('leaves form data unchanged and shows the message in the field', async () => {
    const { screen, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price', minorUnits: true },
      { price: 500 },
    );
    await flush();
    const input = screen.container.querySelector('input')!;
    await typeInto(input, '5.005');

    expect(form.data.price).toBe(500);
    expectInvalid(
      input,
      screen.container.querySelector('.dx-currency-input + .invalid-feedback'),
      'Use no more than 2 decimal places.',
    );
  });

  it('shows a server error for the same field as well, under its own message', async () => {
    const { screen, form } = renderField(
      { key: 'price', type: 'currency', label: 'Price' },
      { price: 5 },
    );
    form.setErrors({ price: ['The price is too high.'] });
    await flush();
    const input = screen.container.querySelector('input')!;
    await typeInto(input, '5.005');

    const messages = Array.from(screen.container.querySelectorAll('.invalid-feedback'))
      .filter((el) => getComputedStyle(el).display !== 'none')
      .map((el) => el.textContent!.trim());
    expect(messages).toEqual(['Use no more than 2 decimal places.', 'The price is too high.']);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('DXForm submit with too many decimal places (#220)', () => {
  async function renderForm() {
    const form = useForm({ price: 5 });
    let submits = 0;
    // A custom step fine enough that the browser's own stepMismatch would NOT
    // block 5.005: only the component's refusal can.
    const fields: FieldDefinition[] = [
      { key: 'price', type: 'currency', label: 'Price', step: 0.001 },
    ];
    const screen = render({
      render: () =>
        h(BApp, {}, () => h(DXForm, { form, fields, onSubmit: () => submits++ })),
    });
    await flush();
    return { screen, form, submitCount: () => submits };
  }

  it('the native submit is blocked while the field holds too many places', async () => {
    const { screen, form, submitCount } = await renderForm();
    const input = screen.container.querySelector('input')!;
    const formElement = screen.container.querySelector('form')!;

    await typeInto(input, '5.005');
    formElement.requestSubmit();
    await flush();
    expect(submitCount()).toBe(0);
    expect(form.data.price).toBe(5);

    // Positive control: once fixed, the same submit goes through.
    await typeInto(input, '5.01');
    formElement.requestSubmit();
    await flush();
    expect(submitCount()).toBe(1);
    expect(form.data.price).toBe(5.01);
  });
});
