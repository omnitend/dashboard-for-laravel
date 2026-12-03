import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h, ref, nextTick } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXCurrencyInput from '../../resources/js/components/extended/DXCurrencyInput.vue';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Render the input bound to a ref model; returns the input el + model. */
function mount(
  props: Record<string, unknown> = {},
  initial: number | null = null,
  slots?: Record<string, () => unknown>,
) {
  const model = ref<number | null>(initial);
  const screen = render({
    render: () =>
      h(BApp, {}, () =>
        h(
          DXCurrencyInput,
          {
            modelValue: model.value,
            'onUpdate:modelValue': (v: number | null) => (model.value = v),
            ...props,
          },
          slots as any,
        ),
      ),
  });
  const input = () => screen.container.querySelector('input') as HTMLInputElement;
  const affixes = () =>
    Array.from(screen.container.querySelectorAll('.input-group-text')).map((el) =>
      el.textContent?.trim(),
    );
  return { screen, model, input, affixes };
}

const type = async (input: HTMLInputElement, text: string) => {
  input.focus();
  input.dispatchEvent(new Event('focus'));
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
};

const blur = async (input: HTMLInputElement) => {
  input.dispatchEvent(new Event('blur'));
  await nextTick();
};

describe('DXCurrencyInput (#152)', () => {
  it('renders the £ prepend by default, and a custom symbol when given', async () => {
    const { screen } = mount();
    await flush();
    expect(screen.container.querySelector('.input-group-text')!.textContent).toBe('£');

    const { screen: eur } = mount({ currencySymbol: '€' });
    await flush();
    expect(eur.container.querySelector('.input-group-text')!.textContent).toBe('€');
  });

  it('seeds the display padded to the minor-unit precision', async () => {
    const { input } = mount({}, 3.8);
    await flush();
    expect(input().value).toBe('3.80');
  });

  it('typing updates the model without reformatting mid-edit', async () => {
    const { model, input } = mount();
    await flush();
    await type(input(), '12.5');
    expect(model.value).toBe(12.5);
    // Mid-edit: NOT padded to 12.50 under the cursor.
    expect(input().value).toBe('12.5');
  });

  it('pads the display on blur', async () => {
    const { input } = mount();
    await flush();
    await type(input(), '12.5');
    await blur(input());
    expect(input().value).toBe('12.50');
  });

  it('clearing the input emits null — never NaN, never ""', async () => {
    const { model, input } = mount({}, 4.2);
    await flush();
    await type(input(), '');
    expect(model.value).toBeNull();
    await blur(input());
    expect(input().value).toBe('');
  });

  it('respects decimals: 0 (a currency with no minor unit)', async () => {
    const { input } = mount({ decimals: 0 }, 500);
    await flush();
    expect(input().value).toBe('500');
  });
});

describe('DXCurrencyInput minorUnits mode (#116)', () => {
  it('displays an integer-pence model as pounds', async () => {
    const { input } = mount({ minorUnits: true }, 1999);
    await flush();
    expect(input().value).toBe('19.99');
  });

  it('typing pounds writes rounded integer pence (float-safe: 19.99 → 1999)', async () => {
    const { model, input } = mount({ minorUnits: true });
    await flush();
    // 19.99 * 100 === 1998.9999999999998 — the round guard is the point.
    await type(input(), '19.99');
    expect(model.value).toBe(1999);
    await type(input(), '0.1');
    expect(model.value).toBe(10);
  });

  it('clearing still emits null in minorUnits mode', async () => {
    const { model, input } = mount({ minorUnits: true }, 250);
    await flush();
    await type(input(), '');
    expect(model.value).toBeNull();
  });

  it('scale follows decimals (decimals 3 → thousandths)', async () => {
    const { model, input } = mount({ minorUnits: true, decimals: 3 }, 1500);
    await flush();
    expect(input().value).toBe('1.500');
    await type(input(), '2.25');
    expect(model.value).toBe(2250);
  });

  it('converts float-artefact products exactly, in both signs (Codex P1)', async () => {
    // 1.005 * 1000 and 2.675 * 1000 are not whole numbers in binary floating
    // point; a value with at most `decimals` places must still land exactly.
    const { model, input } = mount({ minorUnits: true, decimals: 3 });
    await flush();
    await type(input(), '1.005');
    expect(model.value).toBe(1005);
    await type(input(), '2.675');
    expect(model.value).toBe(2675);
    await type(input(), '-1.005');
    expect(model.value).toBe(-1005);
    await type(input(), '-0.001');
    expect(model.value).toBe(-1);
  });

  it('refuses a half unit instead of rounding it, even with a finer custom step (#220)', async () => {
    // Before #220 this was a legal input rounded away from zero (1.005 → 101).
    const { model, input } = mount({ minorUnits: true, step: '0.005' }, 100);
    await flush();
    await type(input(), '1.005');
    expect(model.value).toBe(100);
  });

  it('survives a hostile decimals prop instead of throwing (Codex P2)', async () => {
    // 10 ** -1 and toFixed(101) would throw or disagree; clamp instead.
    const { input } = mount({ decimals: -1 }, 5);
    await flush();
    expect(input().value).toBe('5');

    const { model, input: frac } = mount({ minorUnits: true, decimals: 2.9 }, 199);
    await flush();
    expect(frac().value).toBe('1.99');
    await type(frac(), '2.50');
    expect(model.value).toBe(250);
  });
});


/*
 * The trailing affix (#152 follow-up). A money input very often needs a unit
 * beside the amount — "£ [12.60] Pint", "£ [4.50] per case" — and without one
 * consumers hand-roll a DInputGroup + bare number input, which puts every
 * toFixed/parse foot-gun this leaf exists to remove straight back.
 */
describe('DXCurrencyInput append affix', () => {
  it('renders the `append` prop AFTER the input, keeping the currency prepend first', async () => {
    const { screen, affixes } = mount({ append: 'Pint' }, 12.6);
    await flush();

    expect(affixes()).toEqual(['£', 'Pint']);

    // Order on the page, not just presence: the symbol leads, the unit trails.
    const group = screen.container.querySelector('.input-group')!;
    const parts = Array.from(group.children).map((el) => el.tagName.toLowerCase());
    expect(parts.indexOf('input')).toBeGreaterThan(0);
    expect(parts.indexOf('input')).toBeLessThan(parts.length - 1);
  });

  it('renders arbitrary #append slot content, which wins over the prop', async () => {
    const { screen } = mount({ append: 'ignored' }, 4.5, {
      append: () => h('button', { type: 'button', class: 'unit-picker' }, 'per case'),
    });
    await flush();

    const picker = screen.container.querySelector('button.unit-picker');
    expect(picker).toBeTruthy();
    expect(picker!.textContent).toBe('per case');
    // The prop's default affix is replaced, not rendered alongside.
    expect(screen.container.textContent).not.toContain('ignored');
  });

  it('does not disturb the display/model split — typing, blur padding and null', async () => {
    const { model, input, affixes } = mount({ append: 'each' });
    await flush();
    expect(affixes()).toEqual(['£', 'each']);

    await type(input(), '12.5');
    expect(model.value).toBe(12.5);
    expect(input().value).toBe('12.5');
    await blur(input());
    expect(input().value).toBe('12.50');

    await type(input(), '');
    expect(model.value).toBeNull();
    expect(affixes()).toEqual(['£', 'each']);
  });

  it('works in minorUnits mode and still forwards $attrs to the inner input', async () => {
    const { model, input, affixes } = mount(
      { append: 'Pint', minorUnits: true, placeholder: 'Price', 'aria-label': 'Unit price' },
      1260,
    );
    await flush();

    expect(affixes()).toEqual(['£', 'Pint']);
    expect(input().value).toBe('12.60');
    expect(input().placeholder).toBe('Price');
    expect(input().getAttribute('aria-label')).toBe('Unit price');
    // `append` is a declared prop, so it must NOT leak onto the input element.
    expect(input().hasAttribute('append')).toBe(false);

    await type(input(), '19.99');
    expect(model.value).toBe(1999);
  });
});

/**
 * In a narrow container (a stacked table card, a modal column) a long unit
 * used to crush the amount: Bootstrap gives an input-group control
 * `min-width: 0`. Measured on real layout, against the built theme CSS.
 */
describe('DXCurrencyInput in a narrow container', () => {
  it('keeps the amount at least 5.5rem wide and wraps a long append instead', async () => {
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h('div', { class: 'narrow-currency-host', style: 'width:220px' }, [
            h(DXCurrencyInput, { modelValue: 12.5, append: '10L Bag in Box' }),
          ]),
        ),
    });
    await flush();

    const host = screen.container.querySelector('.narrow-currency-host')!.getBoundingClientRect();
    const group = screen.container.querySelector('.input-group')!;
    const input = group.querySelector('input')!.getBoundingClientRect();
    const [symbol, unit] = Array.from(group.querySelectorAll('.input-group-text')).map((el) =>
      el.getBoundingClientRect(),
    );
    const remInPx = parseFloat(getComputedStyle(document.documentElement).fontSize);

    // The amount keeps room for a price.
    expect(input.width).toBeGreaterThanOrEqual(5.5 * remInPx - 0.5);
    // One line of the group: symbol, amount and unit side by side, inside the
    // host. (Bootstrap overlaps neighbouring borders by 1px.)
    expect(unit.left).toBeGreaterThanOrEqual(input.right - 1.5);
    expect(unit.top).toBeLessThan(input.bottom);
    expect(symbol.right).toBeLessThanOrEqual(input.left + 1.5);
    expect(unit.right).toBeLessThanOrEqual(host.right + 0.5);
    // The unit wrapped onto more than one line rather than crushing the amount.
    const unitLineHeight = parseFloat(getComputedStyle(group.querySelectorAll('.input-group-text')[1]).lineHeight);
    expect(unit.height).toBeGreaterThan(unitLineHeight * 1.5);

    screen.unmount();
  });
});
