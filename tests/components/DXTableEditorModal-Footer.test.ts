import { describe, it, expect, vi, afterEach } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import { BApp } from 'bootstrap-vue-next';
import DXTable from '../../resources/js/components/extended/DXTable.vue';

/*
 * #244 / #257: the edit/create modal's footer actions stack full width when
 * the FOOTER is narrow (measured with useContainerWidth, so a narrow modal on
 * a wide screen stacks too): the commit button first, then Cancel, then
 * Delete, in the DOM as on screen. Above the threshold the row is as it
 * always was: Delete on the left, Cancel and the commit button on the right,
 * each at its content width.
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

// Real transitions for EVERY test here. vitest-browser-vue stubs Transition
// by default, and then BModal never fires `shown`, so its focus trap is never
// active: round 3's focus restore passed stubbed and failed in a real modal,
// where the trap reacted to the moved button by focusing the dialog.
const REAL_TRANSITIONS = { global: { stubs: { transition: false, 'transition-group': false } } };

const renderTable = (extraProps: Record<string, unknown> = {}, renderOptions: Record<string, unknown> = REAL_TRANSITIONS) =>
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
  }, renderOptions);

const modalButton = (label: string) => {
  const button = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn')).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  expect(button, `footer button "${label}"`).toBeTruthy();
  return button!;
};

const footerButtonLabels = () =>
  Array.from(document.querySelectorAll('.modal .modal-footer .btn')).map((button) => button.textContent?.trim());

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
  for (let attempt = 0; attempt < 60 && document.querySelector('.modal.show') === null; attempt++) {
    await wait(50);
  }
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

async function openEdit(extraProps: Record<string, unknown> = {}, renderOptions: Record<string, unknown> = REAL_TRANSITIONS) {
  const screen = renderTable(extraProps, renderOptions);
  await flush();
  (screen.container.querySelector('tbody tr') as HTMLElement).click();
  await settle();
  return screen;
}

async function openCreate(extraProps: Record<string, unknown> = {}, renderOptions: Record<string, unknown> = REAL_TRANSITIONS) {
  const screen = renderTable(extraProps, renderOptions);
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
    // The DOM follows the layout (Tab order is pinned separately below).
    expect(footerButtonLabels()).toEqual(['Save Category', 'Cancel', 'Delete Category']);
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
    expect(footerButtonLabels()).toEqual(['Create Category', 'Cancel']);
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

const activeLabel = () => {
  const active = document.activeElement as HTMLElement | null;
  return active?.matches('.btn') ? active.textContent?.trim() : active?.tagName.toLowerCase();
};

const nameInput = () => {
  const input = document.querySelector<HTMLInputElement>('.modal .modal-body input');
  expect(input).toBeTruthy();
  return input!;
};

/** Tab from the form's last input and read which button each press lands on. */
async function tabOrderFromForm(presses: number) {
  nameInput().focus();
  // The form has two inputs (Name, Slug): start from the last one.
  await userEvent.tab();
  expect((document.activeElement as HTMLInputElement).tagName).toBe('INPUT');
  const landed: Array<string | undefined> = [];
  for (let press = 0; press < presses; press++) {
    await userEvent.tab();
    landed.push(activeLabel());
  }
  return landed;
}

const isStacked = () =>
  document.querySelector('.modal .dx-edit-footer')?.classList.contains('dx-edit-footer--stacked') === true;

describe('DXTableEditorModal footer: Tab order follows the layout (#244)', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeModals();
  });

  it('tabs commit, Cancel, Delete when stacked (phone, edit)', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    await openEdit();
    expect(await tabOrderFromForm(3)).toEqual(['Save Category', 'Cancel', 'Delete Category']);
  });

  it('tabs Create, Cancel when stacked (phone, create)', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    await openCreate();
    expect(await tabOrderFromForm(2)).toEqual(['Create Category', 'Cancel']);
  });

  it('tabs Delete, Cancel, Save on the one-row footer (desktop, edit)', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({ editModalSize: 'md' });
    expect(await tabOrderFromForm(3)).toEqual(['Delete Category', 'Cancel', 'Save Category']);
  });

  /**
   * Proves BModal's focus trap is active in this test: Tab from the last
   * focusable element in the modal wraps to the first one inside it rather
   * than leaving the dialog.
   */
  async function expectFocusTrapActive() {
    const modal = document.querySelector<HTMLElement>('.modal')!;
    const focusables = Array.from(modal.querySelectorAll<HTMLElement>('button, input')).filter(
      (element) => !element.hasAttribute('disabled') && element.getClientRects().length > 0,
    );
    const last = focusables[focusables.length - 1];
    last.focus();
    await userEvent.tab();
    expect(modal.contains(document.activeElement), 'Tab stays inside the modal').toBe(true);
    expect(document.activeElement, 'Tab wrapped').not.toBe(last);
  }

  /** Every footer button inside the footer's box (nothing overflows the modal). */
  function expectButtonsInsideFooter() {
    const footer = footerElement().getBoundingClientRect();
    for (const button of document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn')) {
      const rect = button.getBoundingClientRect();
      expect(rect.left, button.textContent?.trim()).toBeGreaterThanOrEqual(footer.left - 0.5);
      expect(rect.right, button.textContent?.trim()).toBeLessThanOrEqual(footer.right + 0.5);
    }
  }

  it('holds the layout while a footer button has focus, wide to stacked, then applies it', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({ editModalSize: 'md' });
    await expectFocusTrapActive();
    expect(isStacked()).toBe(false);
    modalButton('Save Category').focus();
    expect(activeLabel()).toBe('Save Category');

    await page.viewport(PHONE.width, PHONE.height);
    await settle();
    await wait(100);
    // Focus stays on Save: nothing under it moved.
    expect(activeLabel()).toBe('Save Category');
    expect(isStacked(), 'held while Save has focus').toBe(false);
    expect(footerButtonLabels()).toEqual(['Delete Category', 'Cancel', 'Save Category']);
    // The held one-row layout at phone width still fits the footer.
    expectButtonsInsideFooter();

    // Focus leaves the footer: the stacked layout and its Tab order apply.
    nameInput().focus();
    await settle();
    expect(isStacked()).toBe(true);
    expect(footerButtonLabels()).toEqual(['Save Category', 'Cancel', 'Delete Category']);
    expect(await tabOrderFromForm(3)).toEqual(['Save Category', 'Cancel', 'Delete Category']);
  });

  it('holds the layout while a footer button has focus, stacked to wide, then applies it', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    await openEdit({ editModalSize: 'md' });
    await expectFocusTrapActive();
    expect(isStacked()).toBe(true);
    modalButton('Cancel').focus();

    await page.viewport(DESKTOP.width, DESKTOP.height);
    await settle();
    await wait(100);
    expect(activeLabel()).toBe('Cancel');
    expect(isStacked(), 'held while Cancel has focus').toBe(true);
    expect(footerButtonLabels()).toEqual(['Save Category', 'Cancel', 'Delete Category']);

    nameInput().focus();
    await settle();
    expect(isStacked()).toBe(false);
    expect(footerButtonLabels()).toEqual(['Delete Category', 'Cancel', 'Save Category']);
    expect(await tabOrderFromForm(3)).toEqual(['Delete Category', 'Cancel', 'Save Category']);
  });

  it('does not hold the layout while focus is in the form', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({ editModalSize: 'md' });
    nameInput().focus();
    await page.viewport(PHONE.width, PHONE.height);
    await settle();
    expect(document.activeElement).toBe(nameInput());
    expect(isStacked()).toBe(true);
    expect(footerButtonLabels()).toEqual(['Save Category', 'Cancel', 'Delete Category']);
  });

  /*
   * No flash of the wrong layout: from the click on, every animation frame
   * records whether the modal can be seen (displayed, opacity above 0) and
   * whether the footer is laid out stacked (by rects: Cancel below the
   * commit button). A requestAnimationFrame callback sees the DOM as the
   * previous frame left it, so the samples are what was painted. Every
   * visible sample must already have the final layout.
   */
  for (const [label, viewport, size, expectStacked] of [
    ['phone', PHONE, 'lg', true],
    ['desktop', DESKTOP, 'md', false],
    // A full-screen footer of 440px, inside the 432-456px hysteresis band:
    // the case where a closed modal's 0px used to latch the band (round 3).
    ['band width', { width: 472, height: 844 }, 'lg', false],
  ] as const) {
    it(`paints the right layout from the first visible frame (${label})`, async () => {
      await page.viewport(viewport.width, viewport.height);
      const screen = renderTable({ editModalSize: size }, REAL_TRANSITIONS);
      await flush();

      type Sample = { visible: boolean; opacity: number; stackedByRects: boolean | null };
      let samples: Sample[] = [];
      let sampling = true;
      const sample = () => {
        const modal = document.querySelector<HTMLElement>('.modal');
        const commit = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn'))
          .find((button) => button.textContent?.trim() === 'Save Category');
        const cancel = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn'))
          .find((button) => button.textContent?.trim() === 'Cancel');
        const style = modal ? getComputedStyle(modal) : null;
        const opacity = style ? parseFloat(style.opacity) : 0;
        const visible = style !== null && style.display !== 'none' && opacity > 0;
        const stackedByRects = commit && cancel
          ? cancel.getBoundingClientRect().top >= commit.getBoundingClientRect().bottom
          : null;
        samples.push({ visible, opacity, stackedByRects });
        if (sampling) requestAnimationFrame(sample);
      };
      // The first open, then (after closing with Cancel) the second: BModal
      // keeps the footer mounted while hidden, so the second open starts
      // from whatever the hidden footer left behind.
      for (const open of ['first', 'second']) {
        samples = [];
        sampling = true;
        requestAnimationFrame(sample);
        (screen.container.querySelector('tbody tr') as HTMLElement).click();
        await wait(1000);
        sampling = false;

        const visibleSamples = samples.filter((entry) => entry.visible);
        // Positive control: the modal did become visible, and while fading in
        // (opacity under 1) too, so the early frames were sampled.
        expect(visibleSamples.length, `${open} open`).toBeGreaterThan(3);
        expect(visibleSamples.some((entry) => entry.opacity < 1), `${open} open`).toBe(true);
        for (const entry of visibleSamples) expect(entry.stackedByRects, `${open} open`).toBe(expectStacked);

        modalButton('Cancel').click();
        await wait(600);
        expect(document.querySelector('.modal.show'), 'closed between opens').toBeNull();
      }
    });
  }

  it("leaves the modal's initial focus where it was (the dialog itself)", async () => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.viewport(viewport.width, viewport.height);
      await openEdit({ editModalSize: 'md' }, REAL_TRANSITIONS);
      await wait(400);
      expect((document.activeElement as HTMLElement).classList.contains('modal')).toBe(true);
      await closeModals();
    }
  });

  it('keeps the busy and disabled states through the stacked layout', async () => {
    await page.viewport(PHONE.width, PHONE.height);
    // A save that never answers: the form stays processing.
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => {}));
    await openEdit();
    modalButton('Save Category').click();
    await wait(700); // past DButton's 500ms spinner delay

    const commit = document.querySelector<HTMLButtonElement>('.modal .dx-edit-footer__commit')!;
    expect(commit.getAttribute('aria-busy')).toBe('true');
    expect(commit.disabled).toBe(true);
    expect(commit.textContent?.trim()).toBe('Saving...');
    expect(modalButton('Delete Category').hasAttribute('disabled')).toBe(true);
    expect(modalButton('Cancel').hasAttribute('disabled')).toBe(false);
    expect(isStacked()).toBe(true);
    expect(footerButtonLabels()).toEqual(['Saving...', 'Cancel', 'Delete Category']);
    const content = footerContentBox();
    expect(commit.getBoundingClientRect().left).toBeCloseTo(content.left + 4, 0);
    expect(commit.getBoundingClientRect().right).toBeCloseTo(content.right - 4, 0);
  });
});

describe('DXTableEditorModal footer: review fixes (#244)', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeModals();
  });

  /*
   * BModal keeps the footer mounted while it is hidden. Closing used to
   * report a 0px width that counted as a measurement, so the next open was
   * judged with the hysteresis band: a footer between 432 and 456px was
   * one row on the first open and stacked on the second.
   */
  for (const viewportWidth of [470, 486]) {
    it(`lays a ${viewportWidth - 32}px footer out the same on every open`, async () => {
      await page.viewport(viewportWidth, 844);
      const screen = renderTable({}, REAL_TRANSITIONS);
      await flush();
      for (const open of ['first', 'second', 'third']) {
        (screen.container.querySelector('tbody tr') as HTMLElement).click();
        await settle();
        await wait(400);
        const container = document.querySelector<HTMLElement>('.modal .dx-edit-footer-container')!;
        const width = container.getBoundingClientRect().width;
        expect(width, `${open} open: footer width in the band`).toBeGreaterThanOrEqual(432);
        expect(width, `${open} open: footer width in the band`).toBeLessThan(456);
        expect(isStacked(), `${open} open`).toBe(false);
        expect(footerButtonLabels(), `${open} open`).toEqual(['Delete Category', 'Cancel', 'Save Category']);
        modalButton('Cancel').click();
        await wait(600);
        expect(document.querySelector('.modal.show'), 'closed between opens').toBeNull();
      }
    });
  }

  it('keeps a gap between Delete and Cancel when the labels are long', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({
      editModalSize: 'md',
      deleteText: 'Delete this category and every product in it',
      saveText: 'Save the category and publish',
    });
    expect(isStacked()).toBe(false);
    const remove = modalButton('Delete this category and every product in it').getBoundingClientRect();
    const cancel = modalButton('Cancel').getBoundingClientRect();
    const commit = modalButton('Save the category and publish').getBoundingClientRect();
    // One row (the long labels wrap inside their buttons).
    expect(remove.top).toBeCloseTo(cancel.top, 0);
    expect(cancel.left - remove.right).toBeGreaterThanOrEqual(8 - 0.5); // 0.5rem
    // Control: Cancel to Save was always 0.5rem (the end group's own gap).
    expect(commit.left - cancel.right).toBeGreaterThanOrEqual(8 - 0.5);
  });
});

describe('DXTableEditorModal footer: long labels (#244)', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeModals();
  });

  it('gives all three buttons the row height when a long item name wraps', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await openEdit({ editModalSize: 'md', itemName: 'wholesale supplier price list' });
    expect(isStacked()).toBe(false);
    const remove = modalButton('Delete Wholesale Supplier Price List').getBoundingClientRect();
    const cancel = modalButton('Cancel').getBoundingClientRect();
    const commit = modalButton('Save Wholesale Supplier Price List').getBoundingClientRect();
    // Positive control: the labels really wrapped (a one-line button is 46px).
    expect(commit.height).toBeGreaterThan(60);
    expect(remove.height).toBeCloseTo(commit.height, 0);
    expect(cancel.height).toBeCloseTo(commit.height, 0);
  });
});

describe('DXTableEditorModal footer: held focus and closing (#244)', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeModals();
  });

  it('closing while the layout is held reopens with the right layout from the first visible frame', async () => {
    await page.viewport(DESKTOP.width, DESKTOP.height);
    const screen = renderTable({ editModalSize: 'md' });
    await flush();
    (screen.container.querySelector('tbody tr') as HTMLElement).click();
    await settle();
    modalButton('Save Category').focus();
    await page.viewport(PHONE.width, PHONE.height);
    await settle();
    expect(isStacked(), 'held').toBe(false);

    // Escape closes the modal with Save still focused.
    await userEvent.keyboard('{Escape}');
    await wait(600);
    expect(document.querySelector('.modal.show'), 'closed').toBeNull();

    const samples: Array<{ visible: boolean; stacked: boolean | null }> = [];
    let sampling = true;
    const sample = () => {
      const modal = document.querySelector<HTMLElement>('.modal');
      const style = modal ? getComputedStyle(modal) : null;
      const visible = style !== null && style.display !== 'none' && parseFloat(style.opacity) > 0;
      const buttons = Array.from(document.querySelectorAll<HTMLElement>('.modal .modal-footer .btn'));
      const commit = buttons.find((button) => button.textContent?.trim() === 'Save Category');
      const cancel = buttons.find((button) => button.textContent?.trim() === 'Cancel');
      samples.push({
        visible,
        stacked: commit && cancel ? cancel.getBoundingClientRect().top >= commit.getBoundingClientRect().bottom : null,
      });
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    (screen.container.querySelector('tbody tr') as HTMLElement).click();
    await wait(1000);
    sampling = false;
    const visibleSamples = samples.filter((entry) => entry.visible);
    expect(visibleSamples.length).toBeGreaterThan(3);
    for (const entry of visibleSamples) expect(entry.stacked).toBe(true);
    expect(footerButtonLabels()).toEqual(['Save Category', 'Cancel', 'Delete Category']);
  });
});
