import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-vue';
import { cdp, page } from 'vitest/browser';
import DXTable from '../../resources/js/components/extended/DXTable.vue';
import { customerData, customerFields } from '../fixtures/tableData';

/**
 * #211. In items (Inertia) and client-side modes a busy table was replaced by
 * the loader, so a refresh of rows already on screen removed the rows, the
 * headers and the filter inputs for the length of the request, and the
 * table's height collapsed to the loader's. Now the loader replaces the table
 * only on a first load; after that the table stays mounted and bvn dims it
 * through `aria-busy`, as in provider mode.
 */
const modes = [
  { name: 'items', extraProps: {} },
  { name: 'client-side', extraProps: { clientSide: true } },
];

const filterableFields = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Customer Name', filter: 'text' as const },
];

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

beforeEach(async () => {
  localStorage.removeItem('dxtable-perpage-table');
  // Horizontal room for every column, so heights are not a wrapping accident.
  await page.viewport(1200, 900);
});

describe.each(modes)('DXTable busy refresh with $name rows', ({ extraProps }) => {
  it('keeps the same rows, the headers and the height while busy', async () => {
    const screen = render(DXTable, {
      props: { items: customerData, fields: customerFields, busy: false, ...extraProps },
    });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();

    const table = screen.container.querySelector('table')!;
    const rowsBefore = Array.from(screen.container.querySelectorAll('tbody tr'));
    const heightBefore = table.getBoundingClientRect().height;
    // Positive controls: there is something to keep.
    expect(rowsBefore.length).toBe(customerData.length);
    expect(heightBefore).toBeGreaterThan(100);
    expect(table.getAttribute('aria-busy')).not.toBe('true');

    await screen.rerender({ busy: true });
    await nextFrame();

    const rowsDuring = Array.from(screen.container.querySelectorAll('tbody tr'));
    // The SAME elements, not a re-created table: a remount would lose scroll
    // position and any focus inside a row.
    expect(rowsDuring.length).toBe(rowsBefore.length);
    rowsDuring.forEach((row, index) => expect(row).toBe(rowsBefore[index]));
    expect(screen.container.querySelector('table')).toBe(table);
    expect(screen.container.querySelectorAll('thead th').length).toBe(customerFields.length);
    expect(table.getBoundingClientRect().height).toBe(heightBefore);
    // Shown as busy on the table itself, and no loader beside the rows.
    expect(table.getAttribute('aria-busy')).toBe('true');
    expect(screen.container.querySelector('.dx-loading')).toBeNull();

    await screen.rerender({ busy: false });
    await nextFrame();
    expect(table.getAttribute('aria-busy')).not.toBe('true');
    expect(screen.container.querySelector('tbody tr')).toBe(rowsBefore[0]);
  });

  it('keeps the row count while busy', async () => {
    const screen = render(DXTable, {
      props: {
        items: customerData,
        fields: customerFields,
        busy: false,
        itemName: 'customer',
        ...extraProps,
      },
    });
    const count = new RegExp(`${customerData.length} customers`);
    await expect.element(screen.getByText(count)).toBeVisible();

    await screen.rerender({ busy: true });
    await nextFrame();
    await expect.element(screen.getByText(count)).toBeVisible();
  });

  it('still honours the deprecated loading prop for a refresh', async () => {
    const screen = render(DXTable, {
      props: { items: customerData, fields: customerFields, loading: false, ...extraProps },
    });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();
    const firstRow = screen.container.querySelector('tbody tr');

    await screen.rerender({ loading: true });
    await nextFrame();
    expect(screen.container.querySelector('tbody tr')).toBe(firstRow);
    expect(screen.container.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
  });

  it('keeps a filter input, and the focus in it, through a refresh that has no rows', async () => {
    // A filter matched nothing and the user is changing it: replacing the
    // table would unmount the input they are typing in.
    const screen = render(DXTable, {
      props: {
        items: [],
        fields: filterableFields,
        busy: false,
        emptyText: 'No customers here',
        loadingText: 'Loading customers...',
        ...extraProps,
      },
    });
    await expect.element(screen.getByText('No customers here')).toBeVisible();
    const filterInput = screen.container.querySelector<HTMLInputElement>('thead input')!;
    expect(filterInput).not.toBeNull();
    filterInput.focus();
    expect(document.activeElement).toBe(filterInput);

    await screen.rerender({ busy: true });
    await nextFrame();

    expect(screen.container.querySelector('thead input')).toBe(filterInput);
    expect(document.activeElement).toBe(filterInput);
    // With no rows to dim, the loader says it is working, in place of the
    // empty text and below the headers.
    await expect.element(screen.getByText('No customers here')).not.toBeInTheDocument();
    const loader = screen.container.querySelector('.dx-loading[role="status"]')!;
    expect(loader.textContent).toContain('Loading customers...');
    const tableBottom = screen.container.querySelector('table')!.getBoundingClientRect().bottom;
    expect(loader.getBoundingClientRect().top).toBeGreaterThanOrEqual(tableBottom);

    await screen.rerender({ busy: false });
    await expect.element(screen.getByText('No customers here')).toBeVisible();
    expect(screen.container.querySelector('.dx-loading')).toBeNull();
    expect(screen.container.querySelector('thead input')).toBe(filterInput);
  });

  it('announces a refresh that keeps its rows', async () => {
    const screen = render(DXTable, {
      props: {
        items: customerData,
        fields: customerFields,
        busy: false,
        loadingText: 'Loading customers...',
        ...extraProps,
      },
    });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();
    // The live region is in the page BEFORE it has anything to say.
    const status = screen.container.querySelector('.dx-table-busy-status[role="status"]')!;
    expect(status).not.toBeNull();
    expect(status.textContent).toBe('');

    await screen.rerender({ busy: true });
    await nextFrame();
    expect(screen.container.querySelector('.dx-table-busy-status')).toBe(status);
    expect(status.textContent).toBe('Loading customers...');

    await screen.rerender({ busy: false });
    await nextFrame();
    expect(status.textContent).toBe('');
  });

  it('keeps the rows when the consumer has a table-busy slot', async () => {
    // bvn renders that slot INSTEAD of the rows; it is a provider-mode slot.
    const screen = render(DXTable, {
      props: { items: customerData, fields: customerFields, busy: false, ...extraProps },
      slots: { 'table-busy': 'Consumer busy row' },
    });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();

    await screen.rerender({ busy: true });
    await nextFrame();
    expect(screen.container.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
    expect(screen.container.querySelectorAll('tbody tr').length).toBe(customerData.length);
    expect(screen.container.textContent).not.toContain('Consumer busy row');
  });

  it('shows the loader under the headers when a table mounted idle and empty goes busy', async () => {
    // The "start idle, fetch in onMounted" page: the table has been shown,
    // so this is a refresh, not a first load.
    const screen = render(DXTable, {
      props: { items: [], fields: customerFields, busy: false, ...extraProps },
    });
    await expect.element(screen.getByText(/No .* found/)).toBeVisible();

    await screen.rerender({ busy: true });
    await expect.element(screen.getByText('Loading...')).toBeVisible();
    expect(screen.container.querySelectorAll('thead th').length).toBe(customerFields.length);
    expect(screen.container.querySelectorAll('.dx-loading').length).toBe(1);
  });

  it('replaces the table with the loader on a first load', async () => {
    // Unchanged: busy from the start, with nothing to show yet.
    const screen = render(DXTable, {
      props: {
        items: [],
        fields: customerFields,
        busy: true,
        itemName: 'customer',
        loadingText: 'Loading customers...',
        ...extraProps,
      },
    });
    await expect.element(screen.getByText('Loading customers...')).toBeVisible();
    expect(screen.container.querySelector('table')).toBeNull();
    expect(screen.container.textContent).not.toMatch(/0 customers/);

    // The rows arrive: the table replaces the loader.
    await screen.rerender({ items: customerData, busy: false });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();
    expect(screen.container.querySelector('.dx-loading')).toBeNull();
  });

  it('shows rows that arrive while still busy, dimmed, in place of the first-load loader', async () => {
    const screen = render(DXTable, {
      props: { items: [], fields: customerFields, busy: true, ...extraProps },
    });
    await expect.element(screen.getByText('Loading...')).toBeVisible();

    await screen.rerender({ items: customerData });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();
    expect(screen.container.querySelector('.dx-loading')).toBeNull();
    expect(screen.container.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
  });
});

describe('DXTable busy refresh, built styles', () => {
  afterEach(async () => {
    await cdp().send('Emulation.setEmulatedMedia', { features: [] });
  });

  const mountIdleTable = async () => {
    const screen = render(DXTable, {
      props: { items: customerData, fields: customerFields, busy: false },
    });
    await expect.element(screen.getByText(customerData[0].name)).toBeVisible();
    return { screen, table: screen.container.querySelector('table')! };
  };

  it('fades the kept table to its dimmed state', async () => {
    // Opacity, not a colour: computed colours ignore opacity.
    const { screen, table } = await mountIdleTable();
    expect(Number(getComputedStyle(table).opacity)).toBe(1);
    expect(getComputedStyle(table).transitionProperty).toContain('opacity');
    expect(parseFloat(getComputedStyle(table).transitionDuration)).toBeGreaterThan(0);

    // A fade, not a switch: the browser reports a transition starting. (Not
    // a part-way opacity read, which a slow frame on CI could miss.)
    const transitionStarted = new Promise<string>((resolve) => {
      table.addEventListener('transitionrun', (event) => resolve(event.propertyName), { once: true });
    });
    await screen.rerender({ busy: true });
    expect(await transitionStarted).toBe('opacity');
    await expect.poll(() => Number(getComputedStyle(table).opacity)).toBe(0.55);

    await screen.rerender({ busy: false });
    await expect.poll(() => Number(getComputedStyle(table).opacity)).toBe(1);
  });

  it('switches without a fade under reduced motion', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    // Positive control: the emulation took.
    expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
    const { screen, table } = await mountIdleTable();

    await screen.rerender({ busy: true });
    await nextFrame();
    expect(Number(getComputedStyle(table).opacity)).toBe(0.55);
  });
});
