/**
 * Every wrapper that binds `$attrs` on its root applies a consumer's
 * attributes ONCE (#244 follow-up): each class token appears exactly once
 * on the one element that receives it, whether the class is a string, an
 * array or an object, and `style`, `id`, `data-*`, `aria-*` and a listener
 * arrive too, the listener firing once per click.
 *
 * These wrappers bind no class of their own, so before `inheritAttrs:
 * false` the double application was invisible here: Vue's merge only
 * repeats class tokens when the root's class comes from two different
 * sources (DButton's own classes plus the consumer's). This file therefore
 * pins the result; attrs-root-bind-guard.test.ts is what fails on the
 * pattern itself, and this one goes red as soon as a wrapper without the
 * option gains a class binding (checked by adding one to DCard).
 */
import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import { wrapperCases } from './wrapper-attrs-cases';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const classVariants: Array<[string, unknown, string[]]> = [
  ['string', 'cs-a cs-b', ['cs-a', 'cs-b']],
  ['array', ['ca-a', 'ca-b'], ['ca-a', 'ca-b']],
  ['object', { 'co-a': true, 'co-b': true, 'co-off': false }, ['co-a', 'co-b']],
];

const tokensOf = (element: Element) => (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);

describe.each(wrapperCases)('$name applies consumer attributes once', (wrapper) => {
  it.each(classVariants)('a %s class', async (_variant, consumerClass, expectedTokens) => {
    let clicks = 0;
    const screen = render(
      {
        render: () =>
          h(BApp, {}, () =>
            wrapper.render({
              class: consumerClass,
              style: '--wrapper-probe: 1',
              id: `probe-${wrapper.name}`,
              'data-probe': 'yes',
              'aria-label': 'Probe label',
              onClick: () => {
                clicks += 1;
              },
            }),
          ),
      },
      { global: { stubs: { transition: false, 'transition-group': false } } },
    );
    try {
      await wait(60);
      for (const token of expectedTokens) {
        const holders = Array.from(screen.container.querySelectorAll(`.${token}`));
        expect(holders, `${token} lands on one element`).toHaveLength(1);
        const tokens = tokensOf(holders[0]!);
        expect(tokens.filter((candidate) => candidate === token), `class="${holders[0]!.getAttribute('class')}"`).toHaveLength(1);
      }
      expect(screen.container.querySelector('.co-off')).toBeNull();

      const target = screen.container.querySelector<HTMLElement>(`#probe-${wrapper.name}`);
      expect(target, 'id arrives').not.toBeNull();
      expect(target!.getAttribute('data-probe')).toBe('yes');
      expect(screen.container.querySelector('[aria-label="Probe label"]')).not.toBeNull();
      expect(screen.container.querySelector<HTMLElement>('[style*="--wrapper-probe"]')).not.toBeNull();

      // Some bvn components take `onClick` as their own event, emitted from
      // an inner link or button (BNavItem's <a>), so click the innermost one.
      const clickable = target!.querySelector<HTMLElement>('a, button') ?? target!;
      clickable.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(clicks, 'the listener fires once').toBe(1);
    } finally {
      screen.unmount();
    }
  });
});
