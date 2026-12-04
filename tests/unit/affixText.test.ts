/**
 * utils/affixText (#260): how a plaintext value joins its units. The default
 * is a space (the 0.49.0 behaviour); only a prefix SYMBOL joins the value,
 * and a numeric negative's minus goes first only after a currency sign.
 */
import { describe, it, expect } from 'vitest';
import {
  attrsForPlaintext,
  numberInputText,
  withAppendText,
  withPrependText,
} from '../../resources/js/utils/affixText';

describe('withPrependText', () => {
  // [prepend, value text, numeric, expected]
  const table: Array<[string, string, boolean, string]> = [
    ['£', '120', true, '£120'],
    ['£', '-5', true, '-£5'],
    ['£', '0', true, '£0'],
    ['£', '', true, ''],
    ['£', '-5', false, '£-5'],
    ['$', '-5.00', true, '-$5.00'],
    ['R$', '120', true, 'R$120'],
    ['R$', '-5', true, '-R$5'],
    ['kr', '120', true, 'kr 120'],
    ['kr', '-5', true, 'kr -5'],
    ['kr ', '-5', true, 'kr -5'],
    ['CHF', '12.50', true, 'CHF 12.50'],
    ['CHF', '-5.00', true, 'CHF -5.00'],
    ['CHF ', '-5.00', true, 'CHF -5.00'],
    ['approx.', '5', true, 'approx. 5'],
    ['approx.', '-5', true, 'approx. -5'],
    ['No.', '42', true, 'No. 42'],
    ['Tel:', '0123', false, 'Tel: 0123'],
    ['Up to:', '5', true, 'Up to: 5'],
    ['~', '3', true, '~3'],
    // A minus after a non-currency symbol stays with the number.
    ['~', '-3', true, '~-3'],
    ['#', '12', true, '#12'],
    ['#', '-12', false, '#-12'],
    ['#', '-12', true, '#-12'],
    ['@', 'ada', false, '@ada'],
    ['', '120', true, '120'],
    ['', '-5', true, '-5'],
    ['', '', false, ''],
    ['  ', '120', true, '120'],
    ['  ', 'ada', false, 'ada'],
    // A combining mark ends this unit (रु: र + U+0941), not a symbol.
    ['रु', '120', true, 'रु 120'],
    ['रु', '-5', true, 'रु -5'],
    ['every', '2', true, 'every 2'],
    ['approx', '0', true, 'approx 0'],
    ['approx', '', true, ''],
    // A phrase ending in a symbol is spaced; a lone symbol joins.
    ['Temp °', '5', true, 'Temp ° 5'],
    ['Qty +', '5', true, 'Qty + 5'],
    ['Qty +', '-5', true, 'Qty + -5'],
    ['≈', '5', true, '≈5'],
    ['≈', '-5', true, '≈-5'],
    ['±', '5', true, '±5'],
    // Not a currency sign, so the minus is not moved: "±-5" (left as is).
    ['±', '-5', true, '±-5'],
  ];

  it.each(table)('prepend %j, value %j, numeric %s: %j', (prepend, value, numeric, expected) => {
    expect(withPrependText(prepend, value, { numeric })).toBe(expected);
  });

  it('never hoists a minus without the numeric flag', () => {
    expect(withPrependText('£', '-5')).toBe('£-5');
  });
});

describe('withAppendText', () => {
  const table: Array<[string, string | undefined, string]> = [
    ['20', '%', '20%'],
    ['20', '% of takings', '20% of takings'],
    ['120', 'minutes', '120 minutes'],
    ['120', ' minutes ', '120 minutes'],
    ['120', '', '120'],
    ['120', '  ', '120'],
    ['120', undefined, '120'],
    ['', 'minutes', ''],
    ['', '%', ''],
  ];
  it.each(table)('%j + %j: %j', (text, append, expected) => {
    expect(withAppendText(text, append)).toBe(expected);
  });
});

describe('numberInputText', () => {
  it('matches what an <input type="number"> shows for the same model', () => {
    const input = document.createElement('input');
    input.type = 'number';
    for (const model of [120, -2.5, 0, 1e21, 0.1 + 0.2, '42', '1.5e3', 'abc', NaN, Infinity, -Infinity, ' 5 ', '5 ', '', '1,5', '0x10', '1e309', '-1e9999', '1e400', '1e308']) {
      input.value = String(model);
      expect(numberInputText(model), JSON.stringify(String(model))).toBe(input.value);
    }
    expect(numberInputText(null)).toBe('');
    expect(numberInputText(undefined)).toBe('');
  });
});

describe('attrsForPlaintext', () => {
  it('keeps global and descriptive ARIA attributes, drops a control\'s', () => {
    const onBlur = () => {};
    expect(
      attrsForPlaintext({
        class: 'text-end',
        style: 'color: red',
        id: 'n1',
        title: 'Notice',
        lang: 'fr',
        dir: 'rtl',
        hidden: false,
        inert: false,
        translate: 'no',
        'data-test': 'n',
        'aria-label': 'Online notice',
        'aria-labelledby': 'l1',
        'aria-describedby': 'help-1',
        'aria-details': 'd1',
        'aria-hidden': 'true',
        'aria-atomic': 'true',
        'aria-busy': 'false',
        'aria-current': 'page',
        ariaLive: 'polite',
        // A control's: dropped.
        role: 'spinbutton',
        tabindex: 0,
        tabIndex: 0,
        'aria-valuenow': 5,
        'aria-valuemin': 0,
        'aria-valuemax': 9,
        'aria-valuetext': 'five',
        'aria-required': 'true',
        ariaRequired: 'true',
        'aria-readonly': 'true',
        'aria-invalid': 'true',
        'aria-autocomplete': 'list',
        'aria-placeholder': 'x',
        'aria-multiline': 'false',
        'aria-activedescendant': 'o1',
        'aria-expanded': 'false',
        'aria-controls': 'list-1',
        'aria-haspopup': 'listbox',
        'aria-disabled': 'true',
        type: 'number',
        step: 5,
        min: 0,
        max: 9,
        placeholder: 'x',
        readonly: true,
        required: true,
        plaintext: true,
        state: false,
        formatter: () => '',
        name: 'notice',
        autocomplete: 'off',
        contenteditable: 'true',
        onBlur,
      }),
    ).toEqual({
      class: 'text-end',
      style: 'color: red',
      id: 'n1',
      title: 'Notice',
      lang: 'fr',
      dir: 'rtl',
      hidden: false,
      inert: false,
      translate: 'no',
      'data-test': 'n',
      'aria-label': 'Online notice',
      'aria-labelledby': 'l1',
      'aria-describedby': 'help-1',
      'aria-details': 'd1',
      'aria-hidden': 'true',
      'aria-atomic': 'true',
      'aria-busy': 'false',
      'aria-current': 'page',
      'aria-live': 'polite',
    });
  });

  it('writes camelCase ARIA as the attribute, the kebab-case key winning', () => {
    expect(attrsForPlaintext({ ariaDescribedby: 'help' })).toEqual({ 'aria-describedby': 'help' });
    expect(attrsForPlaintext({ ariaDescribedby: 'camel', 'aria-describedby': 'kebab' })).toEqual({
      'aria-describedby': 'kebab',
    });
    expect(attrsForPlaintext({ 'aria-describedby': 'kebab', ariaDescribedby: 'camel' })).toEqual({
      'aria-describedby': 'kebab',
    });
  });

  it('takes nothing from undefined', () => {
    expect(attrsForPlaintext(undefined)).toEqual({});
  });
});
