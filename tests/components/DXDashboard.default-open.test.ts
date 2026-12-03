/**
 * The desktop sidebar's first-visit default (#217): open for every dashboard,
 * with or without `dashboardId`, unless `defaultSidebarHidden` is set. A
 * stored preference wins over the default either way; phones always start
 * closed. The server renders the default, and hydration must agree with it.
 *
 * The runner's window defaults to 414px (a phone), so the desktop cases set
 * a desktop viewport.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { createSSRApp, h, nextTick, ref, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import DXDashboard from '../../resources/js/components/extended/DXDashboard.vue';
import { sampleNavigation } from '../fixtures/navigationData';

const STORAGE_KEY = 'dx-dashboard-default-open-test';
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

const settled = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const dashboardProps = (overrides: Record<string, unknown> = {}) => ({
  navigation: sampleNavigation,
  currentUrl: '/dashboard',
  title: 'My App',
  storageKey: STORAGE_KEY,
  ...overrides,
});

const mountDashboard = async (overrides: Record<string, unknown> = {}) => {
  const screen = render(DXDashboard, {
    props: dashboardProps(overrides),
    slots: { default: '<p class="page-probe">Page</p>' },
  });
  await expect.element(screen.getByText('Page')).toBeInTheDocument();
  await settled();
  return screen;
};

const sidebarOf = (root: ParentNode) => root.querySelector('.dashboard-sidebar') as HTMLElement;
const isHidden = (root: ParentNode) => sidebarOf(root).classList.contains('sidebar-hidden');
const htmlSaysVisible = () => document.documentElement.classList.contains('sidebar-visible');

beforeEach(async () => {
  await page.viewport(DESKTOP.width, DESKTOP.height);
  localStorage.removeItem(STORAGE_KEY);
  document.documentElement.classList.remove('sidebar-visible');
});

afterEach(() => {
  localStorage.removeItem(STORAGE_KEY);
  document.documentElement.classList.remove('sidebar-visible', 'dx-dashboard-menu-open');
});

describe('first visit on a desktop', () => {
  it('opens a dashboard without dashboardId, and marks <html> visible', async () => {
    const screen = await mountDashboard();
    expect(isHidden(screen.container)).toBe(false);
    expect(htmlSaysVisible()).toBe(true);
  });

  it('opens a dashboard with a dashboardId', async () => {
    const screen = await mountDashboard({ dashboardId: 'scoped' });
    expect(isHidden(screen.container)).toBe(false);
  });

  it('starts hidden with defaultSidebarHidden, without a dashboardId', async () => {
    const screen = await mountDashboard({ defaultSidebarHidden: true });
    expect(isHidden(screen.container)).toBe(true);
    expect(htmlSaysVisible()).toBe(false);
  });

  it('starts hidden with defaultSidebarHidden, with a dashboardId', async () => {
    const screen = await mountDashboard({ dashboardId: 'scoped', defaultSidebarHidden: true });
    expect(isHidden(screen.container)).toBe(true);
  });

  it('writes nothing to storage until the user toggles', async () => {
    await mountDashboard();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(null);
  });
});

describe('a stored preference wins over the default', () => {
  it('stays hidden when the user hid it, even though the default is open', async () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    const screen = await mountDashboard();
    expect(isHidden(screen.container)).toBe(true);
    expect(htmlSaysVisible()).toBe(false);
  });

  it('stays open when the user opened it, even with defaultSidebarHidden', async () => {
    localStorage.setItem(STORAGE_KEY, 'false');
    const screen = await mountDashboard({ defaultSidebarHidden: true });
    expect(isHidden(screen.container)).toBe(false);
    expect(htmlSaysVisible()).toBe(true);
  });
});

describe('on a phone', () => {
  it('starts closed with nothing stored, without a dashboardId', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    const screen = await mountDashboard();
    expect(isHidden(screen.container)).toBe(true);
    expect(htmlSaysVisible()).toBe(false);
    // Positive control: the same dashboard is open at a desktop width.
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await settled();
    expect(isHidden(screen.container)).toBe(false);
  });
});

describe('server rendering', () => {
  let app: App | null = null;
  let host: HTMLElement | null = null;

  afterEach(() => {
    app?.unmount();
    host?.remove();
    app = null;
    host = null;
  });

  // Server-render, then hydrate the markup at a desktop width with nothing
  // stored: the first client render must match the server's, and the state
  // after mount must agree with what the server painted.
  const hydrate = async (overrides: Record<string, unknown>) => {
    const serverHtml = await renderToString(
      createSSRApp(() => h(DXDashboard, dashboardProps(overrides))),
    );
    host = document.createElement('div');
    host.innerHTML = serverHtml;
    document.body.appendChild(host);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dashboard = ref<{ sidebarHidden: boolean } | null>(null);
    app = createSSRApp(() => h(DXDashboard, { ...dashboardProps(overrides), ref: dashboard }));
    app.mount(host);
    await nextTick();
    await settled();
    const hydrationWarnings = warn.mock.calls.filter((call) => String(call[0]).includes('Hydration'));
    warn.mockRestore();
    return { serverHtml, dashboard, hydrationWarnings };
  };

  it('renders a dashboard without dashboardId open, and hydrates open', async () => {
    const { serverHtml, dashboard, hydrationWarnings } = await hydrate({});
    expect(serverHtml).toContain('dashboard-sidebar');
    expect(serverHtml).not.toContain('sidebar-hidden');
    expect(hydrationWarnings).toEqual([]);
    expect(dashboard.value?.sidebarHidden).toBe(false);
    expect(isHidden(host!)).toBe(false);
  });

  it('renders defaultSidebarHidden hidden, and hydrates hidden', async () => {
    const { serverHtml, dashboard, hydrationWarnings } = await hydrate({
      dashboardId: 'scoped',
      defaultSidebarHidden: true,
    });
    expect(serverHtml).toContain('sidebar-hidden');
    expect(hydrationWarnings).toEqual([]);
    expect(dashboard.value?.sidebarHidden).toBe(true);
    expect(isHidden(host!)).toBe(true);
  });
});
