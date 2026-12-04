import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DButton from '../../resources/js/components/base/DButton.vue';

/*
 * DButton binds `$attrs` onto BButton itself, after its own classes. Until
 * #244's tidy it ALSO let Vue fall them through onto the same root (no
 * `inheritAttrs: false`), so a consumer's class names were rendered twice
 * ("a b a b"). Other attributes and listeners came through the double
 * binding intact (Vue merges a repeated attribute and de-duplicates the same
 * listener), so the repeated class is what this pins.
 */

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function mountButton(props: Record<string, unknown>) {
  const screen = render({
    render: () => h(BApp, {}, () => h(DButton, props, () => 'Save')),
  });
  await flush();
  const button = screen.container.querySelector('.btn') as HTMLElement;
  return { button };
}

const classTokens = (element: Element) => element.getAttribute('class')!.split(/\s+/).filter(Boolean);

describe('DButton renders a consumer class once', () => {
  it('merges string, array and object classes with its own, each token once', async () => {
    for (const consumerClass of ['my-class extra', ['my-class', 'extra'], { 'my-class': true, extra: true }]) {
      const { button } = await mountButton({ variant: 'primary', icon: 'save', class: consumerClass });
      const tokens = classTokens(button);
      expect(tokens).toEqual(expect.arrayContaining(['btn', 'btn-primary', 'd-inline-flex', 'my-class', 'extra']));
      expect(tokens.length, `class="${button.getAttribute('class')}"`).toBe(new Set(tokens).size);
    }
  });
});
