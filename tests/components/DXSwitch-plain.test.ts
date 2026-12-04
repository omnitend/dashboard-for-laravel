import { describe, it, expect, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXSwitch from '../../resources/js/components/extended/DXSwitch.vue';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import { useForm } from '../../resources/js/composables/useForm';

/*
 * #244: `plain` drops DXSwitch's filled box (no border, tint or padding) and
 * keeps the toggle in its onVariant colours, at input height. The default
 * box is the house style and must not change: its expected values below were
 * read from the build before `plain` existed.
 */

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const themeApplied = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--dx-chart-1').trim() !== '';

const mounted: Array<{ unmount: () => void }> = [];

async function mountSwitch(props: Record<string, unknown>) {
  const screen = render({
    render: () => h(BApp, {}, () => h(DXSwitch, { label: 'Visible on the web shop', ...props })),
  });
  mounted.push(screen);
  for (let attempt = 0; attempt < 150 && !themeApplied(); attempt++) await flush();
  await flush();
  const root = screen.container.querySelector('.dx-switch') as HTMLElement;
  const box = root.querySelector('.form-check') as HTMLElement;
  const input = root.querySelector('.form-check-input') as HTMLElement;
  const label = root.querySelector('.form-check-label') as HTMLElement;
  return { root, box, input, label };
}

/** The colour a plain element gets for `color: var(<name>)`, as computed. */
function resolvedColour(cssValue: string) {
  const probe = document.createElement('span');
  probe.style.color = cssValue;
  document.body.appendChild(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}

const LIME_ON = 'rgb(123, 242, 90)'; // the bare .form-switch ON track
const MAGENTA_OFF_TRACK = 'rgb(250, 225, 241)'; // --dx-switch-off-bg
const NAVY = 'rgb(21, 30, 45)'; // --bs-primary

describe('DXSwitch plain (#244)', () => {
  afterEach(() => {
    mounted.splice(0).forEach((screen) => screen.unmount());
  });

  for (const modelValue of [true, false]) {
    it(`has no box when ${modelValue ? 'on' : 'off'}: no border, no tint, no padding`, async () => {
      const { box } = await mountSwitch({ modelValue, plain: true });
      const style = getComputedStyle(box);
      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(style.borderTopWidth).toBe('0px');
      expect(style.borderLeftWidth).toBe('0px');
      expect(style.paddingLeft).toBe('0px');
      expect(style.paddingRight).toBe('0px');
    });
  }

  it('is as tall as the boxed switch (input height), so it lines up in a form row', async () => {
    const boxed = await mountSwitch({ modelValue: true });
    const plain = await mountSwitch({ modelValue: true, plain: true });
    const boxedHeight = boxed.box.getBoundingClientRect().height;
    expect(boxedHeight).toBeGreaterThan(32);
    expect(plain.box.getBoundingClientRect().height).toBeCloseTo(boxedHeight, 0);
    // Toggle centred on the same line as in the box.
    const plainBox = plain.box.getBoundingClientRect();
    const plainToggle = plain.input.getBoundingClientRect();
    expect(plainToggle.top - plainBox.top).toBeCloseTo(plainBox.bottom - plainToggle.bottom, 0);
  });

  it('shows the label in the normal label colour, not a state ink', async () => {
    const bodyColour = resolvedColour('var(--bs-body-color)');
    for (const modelValue of [true, false]) {
      const { label } = await mountSwitch({ modelValue, plain: true });
      expect(getComputedStyle(label).color).toBe(bodyColour);
    }
  });

  it('keeps the success toggle colours: lime when on, light magenta when off', async () => {
    const on = await mountSwitch({ modelValue: true, plain: true });
    expect(getComputedStyle(on.input).backgroundColor).toBe(LIME_ON);
    const off = await mountSwitch({ modelValue: false, plain: true });
    expect(getComputedStyle(off.input).backgroundColor).toBe(MAGENTA_OFF_TRACK);
  });

  it('keeps the neutral toggle colours: primary when on, plain grey-white when off', async () => {
    const on = await mountSwitch({ modelValue: true, plain: true, onVariant: 'neutral' });
    expect(getComputedStyle(on.input).backgroundColor).toBe(NAVY);
    const off = await mountSwitch({ modelValue: false, plain: true, onVariant: 'neutral' });
    expect(getComputedStyle(off.input).backgroundColor).toBe(resolvedColour('var(--bs-body-bg)'));
  });

  it('locked on (#245): full-strength track, muted label', async () => {
    const { input, label } = await mountSwitch({ modelValue: true, plain: true, disabled: true });
    expect(getComputedStyle(input).opacity).toBe('1');
    expect(getComputedStyle(input).backgroundColor).toBe(LIME_ON);
    expect(getComputedStyle(label).opacity).toBe('0.5');
  });

  it('drops the padding at size="sm" too', async () => {
    const { box } = await mountSwitch({ modelValue: true, plain: true, size: 'sm' });
    const style = getComputedStyle(box);
    expect(style.paddingLeft).toBe('0px');
    expect(style.borderTopWidth).toBe('0px');
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });

  // Control: the default (boxed) switch is unchanged. Values read from the
  // build before `plain` existed.
  it('leaves the default filled box exactly as it was', async () => {
    const on = await mountSwitch({ modelValue: true });
    const onStyle = getComputedStyle(on.box);
    expect(onStyle.backgroundColor).toBe('rgb(195, 250, 170)');
    expect(onStyle.borderTopColor).toBe('rgb(163, 246, 134)');
    expect(onStyle.borderTopWidth).toBe('1px');
    expect(onStyle.padding).toBe('6px 12px');
    expect(getComputedStyle(on.input).backgroundColor).toBe('rgb(114, 136, 111)');
    expect(getComputedStyle(on.label).color).toBe('rgb(21, 60, 4)');

    const off = await mountSwitch({ modelValue: false });
    expect(getComputedStyle(off.box).backgroundColor).toBe('rgb(250, 225, 241)');
    expect(getComputedStyle(off.input).backgroundColor).toBe('rgb(152, 115, 147)');
    expect(getComputedStyle(off.label).color).toBe('rgb(68, 32, 56)');

    const neutralOn = await mountSwitch({ modelValue: true, onVariant: 'neutral' });
    expect(getComputedStyle(neutralOn.box).backgroundColor).toBe('rgb(248, 251, 253)');
    expect(getComputedStyle(neutralOn.box).borderTopColor).toBe(NAVY);
  });
});

describe('DXField switchPlain (#244)', () => {
  afterEach(() => {
    mounted.splice(0).forEach((screen) => screen.unmount());
  });

  async function mountField(fieldExtras: Record<string, unknown>, layout: 'vertical' | 'horizontal') {
    const form = useForm({ visible: true });
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXForm, {
            form,
            layout,
            showSubmit: false,
            fields: [{ key: 'visible', type: 'switch', label: 'Visible', ...fieldExtras }],
          }),
        ),
    });
    mounted.push(screen);
    for (let attempt = 0; attempt < 150 && !themeApplied(); attempt++) await flush();
    await flush();
    const box = screen.container.querySelector('.dx-switch .form-check') as HTMLElement;
    expect(box).toBeTruthy();
    return getComputedStyle(box);
  }

  for (const layout of ['vertical', 'horizontal'] as const) {
    it(`renders the plain switch from the field option (${layout})`, async () => {
      const plain = await mountField({ switchPlain: true }, layout);
      expect(plain.borderTopWidth).toBe('0px');
      expect(plain.backgroundColor).toBe('rgba(0, 0, 0, 0)');

      const boxed = await mountField({}, layout);
      expect(boxed.borderTopWidth).toBe('1px');
      expect(boxed.backgroundColor).toBe('rgb(195, 250, 170)');
    });
  }
});

describe('DXSwitch plain in a horizontal form row (#244)', () => {
  afterEach(() => {
    mounted.splice(0).forEach((screen) => screen.unmount());
  });

  /** Vertical centre of an element's first line of text, from a Range. */
  const textCentre = (element: Element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rect = range.getClientRects()[0];
    expect(rect, 'the element has text').toBeTruthy();
    return rect.top + rect.height / 2;
  };
  const boxCentre = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return rect.top + rect.height / 2;
  };

  it('lines up like an input: row label, switch label and toggle share the input row\'s centre line', async () => {
    await page.viewport(1280, 900);
    const form = useForm({ name: 'Flour', visible: true });
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(DXForm, {
            form,
            layout: 'horizontal',
            showSubmit: false,
            fields: [
              { key: 'name', type: 'text', label: 'Name' },
              { key: 'visible', type: 'switch', label: 'Visible', switchPlain: true, textWhenTrue: 'Shown on the web shop', textWhenFalse: 'Hidden' },
            ],
          }),
        ),
    });
    mounted.push(screen);
    for (let attempt = 0; attempt < 150 && !themeApplied(); attempt++) await flush();
    await flush();

    const nameRow = screen.container.querySelector('[data-dx-field-key="name"]')!;
    const switchRow = screen.container.querySelector('[data-dx-field-key="visible"]')!;
    const nameLabel = nameRow.querySelector('label')!;
    const input = nameRow.querySelector('input.form-control')!;
    const switchRowLabel = switchRow.querySelector('label.col-form-label, legend.col-form-label')!;
    const switchText = switchRow.querySelector('.form-check-label')!;
    const toggle = switchRow.querySelector('.form-check-input')!;
    expect(switchRow.querySelector('.dx-switch--plain'), 'the plain switch rendered').toBeTruthy();

    // The text row: how far the label's text sits from the input's centre.
    const inputRowOffset = textCentre(nameLabel) - boxCentre(input);
    // The switch row must sit the same way: its label, the switch's own
    // label and the toggle all on the row's centre line.
    const switchRowCentre = textCentre(switchRowLabel) - inputRowOffset;
    expect(boxCentre(toggle)).toBeCloseTo(switchRowCentre, 0);
    expect(textCentre(switchText)).toBeCloseTo(switchRowCentre, 0);
  });
});
