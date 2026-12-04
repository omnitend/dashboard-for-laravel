import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DButton from '../../resources/js/components/base/DButton.vue';

/*
 * #244: `underline` on a link-variant DButton makes it read as a link (the
 * theme's link colour, underlined, no grey hover surface) instead of the
 * quiet ghost button. Without it, and on other variants, nothing changes:
 * those expected values were read from the build before the prop existed.
 */

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
// Bootstrap's .btn transitions colour and background over 0.15s.
const afterTransition = () => new Promise((resolve) => setTimeout(resolve, 300));
const themeApplied = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--dx-chart-1').trim() !== '';

const mounted: Array<{ unmount: () => void }> = [];

async function mountButton(props: Record<string, unknown>) {
  const screen = render({
    render: () => h(BApp, {}, () => h(DButton, props, () => 'View invoice')),
  });
  mounted.push(screen);
  for (let attempt = 0; attempt < 150 && !themeApplied(); attempt++) await flush();
  await flush();
  return screen.container.querySelector('.btn') as HTMLElement;
}

/** What a real link computes to for colour, at rest and hovered. */
function linkColours() {
  const probe = document.createElement('span');
  document.body.appendChild(probe);
  probe.style.color = 'var(--bs-link-color)';
  const rest = getComputedStyle(probe).color;
  probe.style.color = 'var(--bs-link-hover-color)';
  const hover = getComputedStyle(probe).color;
  probe.remove();
  return { rest, hover };
}

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

describe('DButton underline (#244)', () => {
  afterEach(async () => {
    await userEvent.unhover(document.body);
    mounted.splice(0).forEach((screen) => screen.unmount());
  });

  it('renders a link-variant button in the link colour, underlined', async () => {
    const button = await mountButton({ variant: 'link', underline: true });
    const style = getComputedStyle(button);
    const { rest } = linkColours();
    expect(rest).toBe('rgb(21, 30, 45)'); // the brand navy, not the body colour
    expect(style.color).toBe(rest);
    expect(style.textDecorationLine).toBe('underline');
  });

  it('hovers as a link: link hover colour, still underlined, no grey surface', async () => {
    const button = await mountButton({ variant: 'link', underline: true });
    await userEvent.hover(button);
    await afterTransition();
    const style = getComputedStyle(button);
    expect(style.backgroundColor).toBe(TRANSPARENT);
    expect(style.color).toBe(linkColours().hover);
    expect(style.textDecorationLine).toBe('underline');
  });

  it('is the neutral grey text when disabled', async () => {
    const button = await mountButton({ variant: 'link', underline: true, disabled: true });
    const style = getComputedStyle(button);
    expect(style.color).toBe('rgb(108, 117, 125)');
    expect(style.backgroundColor).toBe(TRANSPARENT);
  });

  // Controls: the ghost link and other variants are unchanged.
  it('leaves the ghost link button as it was without the prop', async () => {
    const button = await mountButton({ variant: 'link' });
    const style = getComputedStyle(button);
    expect(style.color).toBe('rgb(33, 37, 41)');
    expect(style.textDecorationLine).toBe('none');
    await userEvent.hover(button);
    await afterTransition();
    expect(getComputedStyle(button).backgroundColor).not.toBe(TRANSPARENT);
  });

  it('is ignored on a non-link variant', async () => {
    const button = await mountButton({ variant: 'primary', underline: true });
    const style = getComputedStyle(button);
    expect(button.classList.contains('dx-btn-link--underline')).toBe(false);
    expect(style.color).toBe('rgb(233, 240, 248)');
    expect(style.backgroundColor).toBe('rgb(21, 30, 45)');
    expect(style.textDecorationLine).toBe('none');
  });
});
