import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DButton from '../../resources/js/components/base/DButton.vue';

/*
 * DButton binds `$attrs` onto BButton itself, after its own classes. Until
 * #244's tidy it ALSO let Vue fall them through onto the same root (no
 * `inheritAttrs: false`), so every attribute was applied twice: array and
 * object classes rendered each token twice ("a b a b"). Each consumer
 * attribute must reach the <button> exactly once, and a click listener must
 * fire exactly once.
 */

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function mountButton(props: Record<string, unknown>) {
  let clicks = 0;
  const screen = render({
    render: () =>
      h(BApp, {}, () => h(DButton, { ...props, onClick: () => { clicks += 1; } }, () => 'Save')),
  });
  await flush();
  const button = screen.container.querySelector('.btn') as HTMLElement;
  return { button, clicks: () => clicks };
}

const classTokens = (element: Element) => element.getAttribute('class')!.split(/\s+/).filter(Boolean);

describe('DButton forwards consumer attributes once', () => {
  it('merges string, array and object classes with its own, each token once', async () => {
    for (const consumerClass of ['my-class extra', ['my-class', 'extra'], { 'my-class': true, extra: true }]) {
      const { button } = await mountButton({ variant: 'primary', icon: 'save', class: consumerClass });
      const tokens = classTokens(button);
      expect(tokens).toEqual(expect.arrayContaining(['btn', 'btn-primary', 'd-inline-flex', 'my-class', 'extra']));
      expect(tokens.length, `class="${button.getAttribute('class')}"`).toBe(new Set(tokens).size);
    }
  });

  it('forwards style, id, data-* and aria-* to the button', async () => {
    const { button } = await mountButton({
      style: 'margin-top: 3px',
      id: 'save-button',
      'data-testid': 'save',
      'aria-label': 'Save the order',
      type: 'submit',
    });
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('style')).toBe('margin-top: 3px;');
    expect(button.id).toBe('save-button');
    expect(button.dataset.testid).toBe('save');
    expect(button.getAttribute('aria-label')).toBe('Save the order');
    expect(button.getAttribute('type')).toBe('submit');
  });

  it('fires a click listener exactly once per click', async () => {
    const { button, clicks } = await mountButton({ variant: 'primary' });
    button.click();
    await flush();
    expect(clicks()).toBe(1);
    button.click();
    await flush();
    expect(clicks()).toBe(2);
  });
});
