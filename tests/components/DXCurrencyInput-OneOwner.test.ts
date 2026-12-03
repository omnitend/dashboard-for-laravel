/**
 * #273: DXCurrencyInput owns its text in one place. BFormInput is driven
 * CONTROLLED (prop + update listener, so it keeps no copy of the typed text),
 * every input is judged in the component's own handler, and minor units are
 * converted from the typed DIGITS, not by float multiplication.
 */
import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import { h, nextTick, ref } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXCurrencyInput from '../../resources/js/components/extended/DXCurrencyInput.vue';
import DXField from '../../resources/js/components/extended/DXField.vue';
import { useForm } from '../../resources/js/composables/useForm';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = async () => {
  await flush();
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  await flush();
};

function mount(
  props: Record<string, unknown> = {},
  initial: number | null = null,
  appProps: Record<string, unknown> = {},
) {
  const model = ref<number | null>(initial);
  const symbol = ref('£');
  const screen = render({
    render: () =>
      h(BApp, appProps, () =>
        h(DXCurrencyInput, {
          modelValue: model.value,
          currencySymbol: symbol.value,
          'onUpdate:modelValue': (value: number | null) => {
            model.value = value;
          },
          ...props,
        }),
      ),
  });
  const input = () => screen.container.querySelector('input') as HTMLInputElement;
  return { screen, model, symbol, input };
}

async function paste(input: HTMLInputElement, text: string) {
  await userEvent.fill(input, text);
  await settle();
}

describe('DXCurrencyInput: minor units from the typed digits (#273)', () => {
  it('stores a 16-digit amount exactly', async () => {
    const { model, input } = mount({ minorUnits: true }, 0);
    await flush();
    await paste(input(), '12345678901234.56');
    // Float multiplication gave 1234567890123460.
    expect(model.value).toBe(1234567890123456);
  });

  it.each([
    ['19.99', 1999],
    ['1.15', 115],
    ['-0.01', -1],
    ['0.10', 10],
    ['3', 300],
    ['1.5e1', 1500],
    ['25e-2', 25],
  ])('%s at 2 decimals is %d minor units', async (typed, expected) => {
    const { model, input } = mount({ minorUnits: true }, 0);
    await flush();
    await paste(input(), typed);
    expect(model.value).toBe(expected);
  });

  it('judges an exponent by its digits: 1.000000000000001e0 has 15 places', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    await paste(input(), '1.000000000000001e0');
    // toPrecision(15) used to round the excess away and accept it.
    expect(model.value).toBe(5);
    expect(input().value).toBe('5.00');
  });
});

describe('DXCurrencyInput: one owner of the text (#273)', () => {
  it('a consumer formatter that rewrites on change cannot make the text differ from the model', async () => {
    const formatter = (value: string, event: Event) => (event.type === 'change' ? '9.00' : value);
    const { model, input } = mount({ formatter }, 5);
    await flush();
    await paste(input(), '6.00');
    input().dispatchEvent(new Event('change', { bubbles: true }));
    input().blur();
    await settle();
    expect(Number(input().value)).toBe(model.value);
  });

  it('a consumer debounce cannot show refused text from a pending buffer', async () => {
    const { model, input } = mount({ debounce: 300 }, 5);
    await flush();
    await paste(input(), '5.005');
    expect(input().value).toBe('5.00');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
  });

  it('a re-render after a refusal keeps the restored text', async () => {
    const { symbol, model, input } = mount({}, 5);
    await flush();
    await paste(input(), '5.005');
    symbol.value = '€';
    await nextTick();
    await settle();
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
  });

  it("keeps the form group's label pointing at the input", async () => {
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXField, {
            field: { key: 'price', type: 'currency', label: 'Price' },
            form: useForm({ price: 3.8 }),
          }),
        ),
    });
    await flush();
    const label = screen.container.querySelector('label') as HTMLLabelElement;
    const input = screen.container.querySelector('input') as HTMLInputElement;
    expect(input.id).not.toBe('');
    expect(label.htmlFor).toBe(input.id);
  });
});

describe('DXCurrencyInput: review of #274', () => {
  /** Errors thrown in a handler reach Vue's error handler, then the window. */
  const collectErrors = () => {
    const errors: string[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.message);
    window.addEventListener('error', onError);
    return { errors, stop: () => window.removeEventListener('error', onError) };
  };

  it.each([['1e-999999999'], ['1e-50000']])(
    'a huge negative exponent (%s) is refused without throwing or stalling',
    async (typed) => {
      const { errors, stop } = collectErrors();
      const { model, input, screen } = mount({}, 5);
      await flush();
      const started = performance.now();
      await paste(input(), typed);
      stop();
      expect(errors).toEqual([]);
      expect(performance.now() - started).toBeLessThan(1000);
      expect(model.value).toBe(5);
      expect(input().value).toBe('5.00');
      expect(screen.container.querySelector('.dx-currency-input__message')?.textContent?.trim()).toBe(
        'Use no more than 2 decimal places.',
      );
    },
  );

  it('zero with a huge exponent in minor units is 0, without throwing', async () => {
    const { errors, stop } = collectErrors();
    const { model, input } = mount({ minorUnits: true }, 500);
    await flush();
    await paste(input(), '0e999999999');
    stop();
    expect(errors).toEqual([]);
    expect(model.value).toBe(0);
  });

  it('an amount past what a number holds in minor units (1e307) is refused, not stored as Infinity', async () => {
    const { model, input, screen } = mount({ minorUnits: true }, 500);
    await flush();
    await paste(input(), '1e307');
    expect(model.value).toBe(500);
    expect(input().value).toBe('5.00');
    expect(screen.container.querySelector('.dx-currency-input__message')?.textContent?.trim()).toBe(
      'Use a smaller amount.',
    );
  });

  it('text past what a number holds (1e400) is unparseable to the browser: nothing stored, restored on blur', async () => {
    const { model, input } = mount({}, 5);
    await flush();
    await paste(input(), '1e400');
    // Chrome reports "" with validity.badInput: the transient path.
    expect(input().validity.badInput).toBe(true);
    expect(model.value).toBe(5);
    input().blur();
    await settle();
    expect(input().value).toBe('5.00');
  });

  it('a BApp default debounce cannot show refused text from bvn\'s pending buffer', async () => {
    const { model, input } = mount({}, 5, { defaults: { BFormInput: { debounce: 300 } } });
    await flush();
    await paste(input(), '5.005');
    expect(input().value).toBe('5.00');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(input().value).toBe('5.00');
    expect(model.value).toBe(5);
  });

  it('a BApp default formatter cannot write the element', async () => {
    const { model, input } = mount({}, 5, {
      defaults: { BFormInput: { formatter: () => '9.00' } },
    });
    await flush();
    await paste(input(), '6.00');
    expect(input().value).toBe('6.00');
    expect(model.value).toBe(6);
  });

  it('an @input listener reads the formatted text the field took', async () => {
    const seen: string[] = [];
    const formatter = (value: string) => (value === '7' ? '7.5' : value);
    const { input } = mount(
      { formatter, onInput: (event: Event) => seen.push((event.target as HTMLInputElement).value) },
      5,
    );
    await flush();
    await paste(input(), '7');
    expect(seen.at(-1)).toBe('7.5');
  });

  it.each([[' 5 '], ['5.'], ['+5']])(
    'formatter output a number input cannot hold (%j) is ignored, so the field never blanks',
    async (output) => {
      const formatter = (value: string) => (value === '6' ? output : value);
      const { model, input } = mount({ formatter }, 5);
      await flush();
      await paste(input(), '6');
      expect(input().value).toBe('6');
      expect(model.value).toBe(6);
    },
  );
});
