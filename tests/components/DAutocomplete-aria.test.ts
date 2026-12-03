import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { page } from 'vitest/browser';
import { h, nextTick, ref } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DAutocomplete from '../../resources/js/components/base/DAutocomplete.vue';

/*
 * #247. BAutocomplete has no attr handling, so `aria-label` (and labelledby /
 * describedby) bound on DAutocomplete landed on bvn's outer root, and the
 * `<input>` (with only a placeholder) had no accessible name. DAutocomplete
 * moves the three onto the text input and off the wrapper.
 *
 * Every test finds the input first (role="combobox" is reka-ui's), so an
 * absence check cannot pass on a control that never rendered.
 */

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const options = [
  { value: 'apple', text: 'Apple' },
  { value: 'pear', text: 'Pear' },
];

const ARIA_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'aria-describedby'] as const;

const renderAutocomplete = async (props: Record<string, unknown> = {}, before: () => unknown = () => null) => {
  const screen = render({
    render: () =>
      h(BApp, {}, () => [
        before(),
        h(DAutocomplete, { options, modelValue: null, placeholder: 'Add…', ...props }),
      ]),
  });
  await wait(80);
  const input = screen.container.querySelector('input[role="combobox"]') as HTMLInputElement | null;
  expect(input).not.toBeNull();
  return { screen, input: input as HTMLInputElement };
};

/** Every element in the container carrying `name`, so "only on the input" is exact. */
const carriers = (container: HTMLElement, name: string) =>
  [...container.querySelectorAll(`[${name}]`)].filter(
    // reka's own aria-* on the input are not ours; filter by the value we set.
    (element) => element.getAttribute(name)?.startsWith('test-') ?? false,
  );

describe('DAutocomplete: aria-label/labelledby/describedby reach the input (#247)', () => {
  it('gives the input an accessible name from aria-label', async () => {
    await renderAutocomplete({ 'aria-label': 'Add an item' });
    await expect.element(page.getByRole('combobox', { name: 'Add an item' })).toBeInTheDocument();
  });

  it.each(ARIA_ATTRIBUTES)('puts %s on the input and nowhere else', async (attributeName) => {
    const value = `test-${attributeName}`;
    const { screen, input } = await renderAutocomplete({ [attributeName]: value });

    expect(input.getAttribute(attributeName)).toBe(value);
    expect(carriers(screen.container, attributeName)).toEqual([input]);
    const wrapper = screen.container.querySelector('.d-autocomplete') as HTMLElement;
    expect(wrapper.hasAttribute(attributeName)).toBe(false);
  });

  it('accepts the camelCase spelling from a render function', async () => {
    const { screen, input } = await renderAutocomplete({ ariaLabel: 'test-camel' });
    expect(input.getAttribute('aria-label')).toBe('test-camel');
    expect(carriers(screen.container, 'aria-label')).toEqual([input]);
  });

  it('names the input from aria-labelledby and describes it from aria-describedby', async () => {
    await renderAutocomplete(
      { 'aria-labelledby': 'picker-label', 'aria-describedby': 'picker-hint' },
      () => [
        h('span', { id: 'picker-label' }, 'Choose a fruit'),
        h('span', { id: 'picker-hint' }, 'Type to narrow the list'),
      ],
    );
    const combobox = page.getByRole('combobox', { name: 'Choose a fruit' });
    await expect.element(combobox).toBeInTheDocument();
    await expect.element(combobox).toHaveAccessibleDescription('Type to narrow the list');
  });

  it('sets none of them when none is passed', async () => {
    const { input } = await renderAutocomplete();
    for (const attributeName of ARIA_ATTRIBUTES) {
      expect(input.hasAttribute(attributeName)).toBe(false);
    }
  });

  it('keeps other attributes where they were (on bvn root, not the input)', async () => {
    const { screen, input } = await renderAutocomplete({ 'data-probe': 'kept', 'aria-label': 'test-x' });
    const probed = screen.container.querySelector('[data-probe="kept"]');
    expect(probed).not.toBeNull();
    expect(probed).not.toBe(input);
    expect(probed?.parentElement?.classList.contains('d-autocomplete')).toBe(true);
  });

  it('passes an attribute added after mount, when it started with none, on to bvn', async () => {
    const locked = ref(false);
    const screen = render({
      render: () =>
        h(BApp, {}, () => h(DAutocomplete, { options, ...(locked.value ? { disabled: true } : {}) })),
    });
    await wait(80);
    const input = screen.container.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input.disabled).toBe(false);

    locked.value = true;
    await nextTick();
    await wait(40);
    expect(input.disabled).toBe(true);
  });

  it('follows a reactive change, and removes the attribute when it is unset', async () => {
    const label = ref<string | undefined>('test-first');
    const screen = render({
      render: () =>
        h(BApp, {}, () => h(DAutocomplete, { options, modelValue: null, 'aria-label': label.value })),
    });
    await wait(80);
    const input = screen.container.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input.getAttribute('aria-label')).toBe('test-first');

    label.value = 'test-second';
    await nextTick();
    await wait(20);
    expect(input.getAttribute('aria-label')).toBe('test-second');
    expect(carriers(screen.container, 'aria-label')).toEqual([input]);

    label.value = undefined;
    await nextTick();
    await wait(20);
    expect(input.hasAttribute('aria-label')).toBe(false);
  });

  it('labels a replacement input when the input element is re-rendered', async () => {
    // A consumer `input` slot whose element is swapped (a different tag key):
    // the new <input> must get the label too, not only the first one.
    const variant = ref<'first' | 'second'>('first');
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h(
            DAutocomplete,
            { options, modelValue: null, 'aria-label': 'test-swapped' },
            {
              input: (slotProps: Record<string, unknown>) =>
                h('input', { ...slotProps, key: variant.value, class: `form-control input-${variant.value}` }),
            },
          ),
        ),
    });
    await wait(80);
    const first = screen.container.querySelector('input.input-first') as HTMLInputElement;
    expect(first).not.toBeNull();
    expect(first.getAttribute('aria-label')).toBe('test-swapped');

    variant.value = 'second';
    await nextTick();
    await wait(40);
    const second = screen.container.querySelector('input.input-second') as HTMLInputElement;
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);
    expect(second.getAttribute('aria-label')).toBe('test-swapped');
  });
});
