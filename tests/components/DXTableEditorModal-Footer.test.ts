import { describe, it, expect, vi, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXTable from '../../resources/js/components/extended/DXTable.vue';

/*
 * #244 / #257: the edit/create modal's footer actions stack full width when
 * the FOOTER is narrow (a container query, so a narrow modal on a wide screen
 * stacks too): the commit button first, then Cancel, then Delete. Above the
 * threshold the row is as it always was: Delete on the left, Cancel and the
 * commit button on the right, each at its content width.
 *
 * Everything is measured from rendered rects of the real DXTable modal.
 */

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

const rows = [{ id: 1, name: 'Electronics', slug: 'electronics' }];
const fields = [
  { key: 'name', label: 'Name' },
  { key: 'slug', label: 'Slug' },
];
const editFields = [
  { key: 'name', type: 'text', label: 'Name' },
  { key: 'slug', type: 'text', label: 'Slug' },
];

const renderTable = (extraProps: Record<string, unknown> = {}) =>
  render({
    render: () =>
      h(BApp, {}, () =>
        h(DXTable, {
          items: rows,
          fields,
          editFields,
          itemName: 'category',
          editUrl: '/api/categories/:id',
          deleteUrl: '/api/categories/:id',
          createUrl: '/api/categories',
          ...extraProps,
        }),
      ),
  });

const modalButton = (label: string) => {
  const button = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn')).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  expect(button, `footer button "${label}"`).toBeTruthy();
  return button!;
};

const footerElement = () => {
  const footer = document.querySelector<HTMLElement>('.modal .modal-footer');
  expect(footer).toBeTruthy();
  return footer!;
};

/** The footer's content box: where a full-width row starts and ends. */
const footerContentBox = () => {
  const footer = footerElement();
  const rect = footer.getBoundingClientRect();
  const style = getComputedStyle(footer);
  return {
    left: rect.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth),
    right: rect.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth),
  };
};

/** Waits until the modal's footer buttons have a stable layout (show transition). */
async function settle() {
  let previous = '';
  for (let attempt = 0; attempt < 60; attempt++) {
    await wait(50);
    const buttons = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn'));
    const snapshot = JSON.stringify(buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return [rect.left, rect.top, rect.width, rect.height];
    }));
    if (buttons.length > 0 && snapshot === previous) return;
    previous = snapshot;
  }
}

async function openEdit(extraProps: Record<string, unknown> = {}) {
  const screen = renderTable(extraProps);
  await flush();
  (screen.container.querySelector('tbody tr') as HTMLElement).click();
  await settle();
  return screen;
}

async function openCreate(extraProps: Record<string, unknown> = {}) {
  const screen = renderTable(extraProps);
  await flush();
  const newButton = Array.from(screen.container.querySelectorAll('button')).find(
    (button) => button.textContent?.trim() === 'New Category',
  ) as HTMLElement;
  newButton.click();
  await settle();
  return screen;
}

const closeModals = async () => {
  document.querySelectorAll('.modal, .modal-backdrop').forEach((element) => element.remove());
  await flush();
};

describe('DXTableEditorModal footer: stacked when narrow (#244)', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeModals();
  });

  it('stacks full width on a phone in edit mode: commit, Cancel, Delete', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    await openEdit();

    const commit = modalButton('Save Category').getBoundingClientRect();
    const cancel = modalButton('Cancel').getBoundingClientRect();
    const remove = modalButton('Delete Category').getBoundingClientRect();
    const content = footerContentBox();

    // #257's measurement was Cancel 91px and Create 208px side by side.
    for (const rect of [commit, cancel, remove]) {
      expect(rect.left).toBeCloseTo(content.left + 4, 0);
      expect(rect.right).toBeCloseTo(content.right - 4, 0);
    }
    // One per line, in this order, without overlapping.
    expect(cancel.top).toBeGreaterThanOrEqual(commit.bottom);
    expect(remove.top).toBeGreaterThanOrEqual(cancel.bottom);
    // The reorder is visual only: DOM (and so Tab) order stays Delete,
    // Cancel, commit, as on the one-row footer.
    expect(Array.from(document.querySelectorAll('.modal .modal-footer .btn')).map((button) => button.textContent?.trim()))
      .toEqual(['Delete Category', 'Cancel', 'Save Category']);
  });

  it('stacks on a phone in create mode with no empty space where Delete would be', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    await openCreate();

    const commit = modalButton('Create Category').getBoundingClientRect();
    const cancel = modalButton('Cancel').getBoundingClientRect();
    const content = footerContentBox();
    expect(commit.left).toBeCloseTo(content.left + 4, 0);
    expect(commit.right).toBeCloseTo(content.right - 4, 0);
    expect(cancel.left).toBeCloseTo(content.left + 4, 0);
    expect(cancel.right).toBeCloseTo(content.right - 4, 0);
    expect(cancel.top).toBeGreaterThanOrEqual(commit.bottom);

    // No Delete button, and nothing below Cancel but the footer's own padding.
    expect(Array.from(document.querySelectorAll('.modal .modal-footer .btn')).map((button) => button.textContent?.trim()))
      .toEqual(['Cancel', 'Create Category']);
    const footer = footerElement();
    const footerRect = footer.getBoundingClientRect();
    const bottomSpace = footerRect.bottom - cancel.bottom;
    const footerStyle = getComputedStyle(footer);
    // padding-bottom plus the row's own 0.25rem footer-gap margin, nothing else.
    expect(bottomSpace).toBeLessThanOrEqual(parseFloat(footerStyle.paddingBottom) + parseFloat(footerStyle.borderBottomWidth) + 4 + 1);
  });

  it('stacks in a small modal on a wide screen (it follows the footer, not the viewport)', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({ editModalSize: 'sm' });

    const commit = modalButton('Save Category').getBoundingClientRect();
    const remove = modalButton('Delete Category').getBoundingClientRect();
    const content = footerContentBox();
    expect(commit.left).toBeCloseTo(content.left + 4, 0);
    expect(commit.right).toBeCloseTo(content.right - 4, 0);
    expect(remove.top).toBeGreaterThan(commit.bottom);
  });

  for (const editModalSize of ['md', 'lg'] as const) {
    it(`keeps the one-row footer in a ${editModalSize} modal on a wide screen (edit)`, async () => {
      await page.viewport(DESKTOP.width, DESKTOP.height);
      await openEdit({ editModalSize });

      const commit = modalButton('Save Category').getBoundingClientRect();
      const cancel = modalButton('Cancel').getBoundingClientRect();
      const remove = modalButton('Delete Category').getBoundingClientRect();
      const content = footerContentBox();

      // One row: Delete at the start, Cancel then Save at the end.
      expect(cancel.top).toBeCloseTo(commit.top, 0);
      expect(remove.top).toBeCloseTo(commit.top, 0);
      expect(remove.left).toBeCloseTo(content.left + 4, 0); // the row's 0.25rem footer-gap margin
      expect(commit.right).toBeCloseTo(content.right - 4, 0);
      expect(cancel.right).toBeLessThan(commit.left);
      expect(remove.right).toBeLessThan(cancel.left);
      // Content width, not stretched.
      expect(commit.width).toBeLessThan((content.right - content.left) / 2);
    });
  }

  it('keeps the one-row footer in create mode on a wide screen, buttons at the end', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openCreate({ editModalSize: 'md' });

    const commit = modalButton('Create Category').getBoundingClientRect();
    const cancel = modalButton('Cancel').getBoundingClientRect();
    const content = footerContentBox();
    expect(cancel.top).toBeCloseTo(commit.top, 0);
    expect(commit.right).toBeCloseTo(content.right - 4, 0);
    expect(cancel.right).toBeLessThan(commit.left);
    expect(commit.width).toBeLessThan((content.right - content.left) / 2);
  });

  it('keeps the failure summary full width above the stacked buttons', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({ message: 'The name field is required.', errors: { name: ['The name field is required.'] } }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await openCreate();
    modalButton('Create Category').click();
    let summary: HTMLElement | null = null;
    for (let attempt = 0; attempt < 60 && !summary; attempt++) {
      await wait(50);
      summary = document.querySelector<HTMLElement>('.modal .modal-footer .dx-edit-error-summary');
      if (summary && !summary.textContent?.includes('name field')) summary = null;
    }
    expect(summary, 'the summary renders').toBeTruthy();
    await settle();

    const summaryRect = summary!.getBoundingClientRect();
    const commit = modalButton('Create Category').getBoundingClientRect();
    const content = footerContentBox();
    expect(summaryRect.left).toBeCloseTo(content.left + 4, 0);
    expect(summaryRect.right).toBeCloseTo(content.right - 4, 0);
    expect(commit.top).toBeGreaterThanOrEqual(summaryRect.bottom);
    expect(commit.left).toBeCloseTo(content.left + 4, 0);
    expect(commit.right).toBeCloseTo(content.right - 4, 0);
  });
});
