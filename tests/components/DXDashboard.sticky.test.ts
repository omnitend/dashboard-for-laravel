/**
 * `position: sticky` inside DXDashboard's page (#227).
 *
 * `.dashboard-content` used to set `overflow-x: hidden`, which (by the spec)
 * computes `overflow-y` to `auto` and makes it the scroll container for the
 * whole page. It never scrolls itself (the window does), so every sticky
 * element inside scrolled away with the content. `overflow-x: clip` clips
 * sideways without being a scroll container; `min-width: 0` keeps a wide
 * child from widening the flex item (and with it the document), which
 * `hidden` used to do as a side effect.
 *
 * The navbar scrolls away ON PURPOSE (decided 2026-12-02): it was declared
 * sticky but never stuck, and a sticky header took a third of a small phone
 * held sideways. It is `position: relative` now, and pinned here.
 *
 * Measures rendered rects after scrolling the window. The rules are scoped
 * CSS in the source SFCs, which this test imports directly.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import DXDashboard from '../../resources/js/components/extended/DXDashboard.vue';
import { sampleNavigation, sampleUser } from '../fixtures/navigationData';

const STORAGE_KEY = 'dx-dashboard-sticky-test';

const settled = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/** Scroll the window and wait until two reads agree (Bootstrap scrolls smoothly). */
const scrollWindowTo = async (top: number) => {
  window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
  let previous = -1;
  for (let attempt = 0; attempt < 30; attempt++) {
    await settled();
    if (window.scrollY === previous) return;
    previous = window.scrollY;
  }
};

const mountDashboard = async (options: { wideChild?: boolean } = {}) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(true));
  const screen = render(DXDashboard, {
    props: {
      navigation: sampleNavigation,
      currentUrl: '/dashboard',
      title: 'My App',
      pageTitle: 'Choices',
      user: sampleUser,
      fluid: true,
      dashboardId: 'sticky-test',
      storageKey: STORAGE_KEY,
    },
    slots: {
      default: () => [
        h('div', { style: 'height: 300px' }, 'Intro'),
        h(
          'div',
          { class: 'sticky-probe', style: 'position: sticky; top: 0; background: white' },
          'Save 3 choices',
        ),
        options.wideChild
          ? h('div', { class: 'wide-scroller', style: 'overflow-x: auto' }, [
              h('div', { style: 'width: 1200px; height: 40px' }, 'A wide plan'),
            ])
          : null,
        h('div', { style: 'height: 3000px' }, 'A long list'),
      ],
    },
  });
  await expect.element(screen.getByText('Save 3 choices')).toBeVisible();
  await settled();
  return screen;
};

const rectOf = (root: Element, selector: string): DOMRect => {
  const element = root.querySelector(selector);
  expect(element, `expected an element matching ${selector}`).toBeTruthy();
  return element!.getBoundingClientRect();
};

describe('DXDashboard: sticky elements in the page (#227)', () => {
  afterEach(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    localStorage.removeItem(STORAGE_KEY);
    await page.viewport(414, 896);
  });

  for (const [label, width] of [['desktop', 1280], ['phone', 390]] as const) {
    it(`sticks a page element to the top of the window when it scrolls (${label})`, async () => {
      await page.viewport(width, 800);
      const screen = await mountDashboard();

      await scrollWindowTo(1500);
      // Positive control: the window, not an inner box, scrolled.
      expect(window.scrollY).toBeGreaterThan(1000);
      expect(rectOf(screen.container, '.sticky-probe').top).toBeCloseTo(0, 0);
    });
  }

  it('lets the navbar scroll away with the page (decided 2026-12-02)', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard();
    const navbar = rectOf(screen.container, '.dashboard-navbar');

    await scrollWindowTo(1500);
    expect(rectOf(screen.container, '.dashboard-navbar').bottom).toBeLessThan(0);
    // Same stacking as before: its menus stay above the page.
    const style = getComputedStyle(screen.container.querySelector('.dashboard-navbar')!);
    expect(style.position).toBe('relative');
    expect(style.zIndex).toBe('1000');
    expect(navbar.top).toBeCloseTo(0, 0);
  });

  it('still does not scroll sideways on a phone with a wide child', async () => {
    await page.viewport(390, 800);
    const screen = await mountDashboard({ wideChild: true });

    // Positive control: the child really is wider than the screen.
    const inner = screen.container.querySelector('.wide-scroller > div') as HTMLElement;
    expect(inner.scrollWidth).toBeGreaterThan(390);

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    expect(rectOf(screen.container, '.dashboard-content').width).toBeLessThanOrEqual(390);
  });
});
