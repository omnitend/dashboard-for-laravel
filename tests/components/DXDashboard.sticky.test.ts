/**
 * `position: sticky` inside DXDashboard's page (#227).
 *
 * `.dashboard-content` used to set `overflow-x: hidden`, which (by the spec)
 * computes `overflow-y` to `auto` and makes it the scroll container for the
 * whole page. It never scrolls itself (the window does), so every sticky
 * element inside, the navbar included, scrolled away with the content.
 * `overflow-x: clip` clips sideways without being a scroll container;
 * `min-width: 0` keeps a wide child from widening the flex item (and with it
 * the document), which `hidden` used to do as a side effect.
 *
 * `--dx-dashboard-sticky-top` is the navbar's measured height, published on
 * the layout, so a page's sticky bar sits just under the header even when the
 * header wraps to two rows below `md`.
 *
 * Measures rendered rects after scrolling the window. The overflow rule is
 * scoped CSS in DXDashboard.vue, read by the tests through the built
 * dist/style.css: `npm run build:lib` first.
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

const mountDashboard = async (
  options: { wideChild?: boolean; actions?: boolean; wrapperStyle?: string; stickyTopBar?: boolean } = {},
) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(true));
  const dashboard = (slots: Record<string, unknown>) =>
    h(DXDashboard, dashboardProps, slots);
  const dashboardProps = {
      navigation: sampleNavigation,
      currentUrl: '/dashboard',
      title: 'My App',
      pageTitle: 'Choices',
      user: sampleUser,
      fluid: true,
      dashboardId: 'sticky-test',
      storageKey: STORAGE_KEY,
  };
  const slots = {
      default: () => [
        h('div', { class: 'scroll-target', style: 'height: 40px' }, 'Top field'),
        h('div', { style: 'height: 260px' }, 'Intro'),
        options.stickyTopBar
          ? h('div', { class: 'sticky-top bootstrap-sticky-bar', style: 'background: white; height: 200px' }, 'Bar')
          : null,
        h(
          'div',
          {
            class: 'sticky-probe',
            style: 'position: sticky; top: var(--dx-dashboard-sticky-top); background: white',
          },
          'Save 3 choices',
        ),
        options.wideChild
          ? h('div', { class: 'wide-scroller', style: 'overflow-x: auto' }, [
              h('div', { style: 'width: 1200px; height: 40px' }, 'A wide plan'),
            ])
          : null,
        h('div', { style: 'height: 3000px' }, 'A long list'),
      ],
      ...(options.actions
        ? {
            'navbar-actions': () =>
              h('button', { class: 'btn btn-primary' }, 'A long page action label'),
          }
        : {}),
  };
  const screen = render({
    render: () =>
      options.wrapperStyle
        ? h('div', { style: options.wrapperStyle }, [dashboard(slots)])
        : dashboard(slots),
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

  it('keeps the navbar and a sticky page element in view when the window scrolls (desktop)', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard();

    await scrollWindowTo(1500);
    expect(window.scrollY).toBeGreaterThan(1000);

    const navbar = rectOf(screen.container, '.dashboard-navbar');
    const probe = rectOf(screen.container, '.sticky-probe');
    expect(navbar.top).toBe(0);
    expect(probe.top).toBeCloseTo(navbar.bottom, 0);
  });

  it('puts a sticky element under a navbar that wraps to two rows (phone)', async () => {
    await page.viewport(390, 800);
    const screen = await mountDashboard({ actions: true });

    const headerHeight = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--dx-dashboard-header-height'),
    );
    const navbarHeight = rectOf(screen.container, '.dashboard-navbar').height;
    // Positive control: the case the measured token exists for.
    expect(navbarHeight).toBeGreaterThan(headerHeight);

    await scrollWindowTo(1500);
    const navbar = rectOf(screen.container, '.dashboard-navbar');
    const probe = rectOf(screen.container, '.sticky-probe');
    expect(navbar.top).toBe(0);
    expect(probe.top).toBeCloseTo(navbar.bottom, 0);
  });

  it('follows the navbar when its height changes', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard({ actions: true });
    const layout = screen.container.querySelector('.dashboard-layout') as HTMLElement;
    const wide = parseFloat(layout.style.getPropertyValue('--dx-dashboard-sticky-top'));
    expect(wide).toBeCloseTo(rectOf(screen.container, '.dashboard-navbar').height, 0);

    await page.viewport(390, 800);
    await settled();
    await settled();
    const narrow = parseFloat(layout.style.getPropertyValue('--dx-dashboard-sticky-top'));
    expect(narrow).toBeGreaterThan(wide);
    expect(narrow).toBeCloseTo(rectOf(screen.container, '.dashboard-navbar').height, 0);
  });

  it('measures the navbar in layout px under a scaled ancestor', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard({
      wrapperStyle: 'transform: scale(0.5); transform-origin: 0 0',
    });

    await scrollWindowTo(600);
    expect(window.scrollY).toBeGreaterThan(300);
    const navbar = rectOf(screen.container, '.dashboard-navbar');
    const probe = rectOf(screen.container, '.sticky-probe');
    // Positive control: the rect really is scaled.
    expect(navbar.height).toBeLessThan(40);
    expect(probe.top).toBeCloseTo(navbar.bottom, 0);
  });

  it('leaves the token unset outside a dashboard, so a fallback applies', async () => {
    await page.viewport(1280, 800);
    expect(getComputedStyle(document.body).getPropertyValue('--dx-dashboard-sticky-top').trim()).toBe('');
    const bare = document.createElement('div');
    bare.className = 'dashboard-layout';
    document.body.append(bare);
    try {
      // Before mount (or server-rendered), the layout falls back to the header height.
      expect(getComputedStyle(bare).getPropertyValue('--dx-dashboard-sticky-top').trim()).toBe(
        getComputedStyle(document.documentElement).getPropertyValue('--dx-dashboard-header-height').trim(),
      );
    } finally {
      bare.remove();
    }
  });

  it('scrolls an element into view below the navbar, not under it', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard();
    await scrollWindowTo(2000);

    screen.container.querySelector<HTMLElement>('.scroll-target')!.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
    await scrollWindowTo(window.scrollY);
    const navbar = rectOf(screen.container, '.dashboard-navbar');
    const target = rectOf(screen.container, '.scroll-target');
    // Positive control: the window did scroll back up to it.
    expect(window.scrollY).toBeLessThan(2000);
    expect(target.top).toBeGreaterThanOrEqual(navbar.bottom - 0.5);
  });

  it('keeps the navbar above a Bootstrap .sticky-top bar scrolled under it', async () => {
    await page.viewport(1280, 800);
    const screen = await mountDashboard({ stickyTopBar: true });
    await scrollWindowTo(1500);

    const navbar = rectOf(screen.container, '.dashboard-navbar');
    const bar = rectOf(screen.container, '.bootstrap-sticky-bar');
    // Positive control: the bar sits at the top of the window, overlapping the navbar.
    expect(bar.top).toBeLessThan(navbar.bottom);
    const hit = document.elementFromPoint(navbar.left + navbar.width / 2, navbar.top + navbar.height / 2);
    expect(hit?.closest('.dashboard-navbar')).toBeTruthy();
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
