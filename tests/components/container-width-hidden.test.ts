import { describe, it, expect } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-vue';
import { defineComponent, h, ref } from 'vue';
import { useContainerWidth } from '../../resources/js/composables/useContainerWidth';
import { BApp } from 'bootstrap-vue-next';
import DXForm from '../../resources/js/components/extended/DXForm.vue';
import DXStackingTable from '../../resources/js/components/extended/DXStackingTable.vue';
import { useForm } from '../../resources/js/composables/useForm';

/*
 * #244 review: useContainerWidth's hysteresis band must not latch through a
 * hidden container. Hiding an observed element (display:none: a v-show, a
 * hidden tab pane, a closed modal that stays mounted) makes the
 * ResizeObserver report 0px. That used to count as a measurement ("below,
 * from a measurement"), so when the element came back at a width inside the
 * band (threshold to threshold + 24) it stayed on the narrow layout, where a
 * first render at the same width is wide. A hidden element is unmeasured,
 * so the next real width is judged against the plain threshold.
 */

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const frames = async (count = 3) => {
  for (let index = 0; index < count; index++) {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  }
  await wait(0);
};

/** Renders `child` inside a fixed-width box that a ref can hide (v-show style). */
function renderInToggleableBox(width: number, child: () => unknown) {
  const shown = ref(true);
  const screen = render({
    render: () =>
      h(BApp, {}, () =>
        h('div', { class: 'toggleable-box', style: { width: `${width}px`, display: shown.value ? '' : 'none' } }, [child()]),
      ),
  });
  return { screen, shown };
}

describe('useContainerWidth: a hidden container is unmeasured', () => {
  it('DXForm auto layout: horizontal again after being hidden, at a width in the band', async () => {
    await page.viewport(1280, 900);
    // DXForm's auto threshold is 640 with a 24px band: 650 is in the band.
    const form = useForm({ name: 'Ada' });
    const { screen, shown } = renderInToggleableBox(650, () =>
      h(DXForm, { form, layout: 'auto', showSubmit: false, fields: [{ key: 'name', type: 'text', label: 'Name' }] }),
    );
    await frames();
    const isHorizontal = () =>
      screen.container.querySelector('.dx-form--horizontal') !== null;
    expect(isHorizontal(), 'first render at 650px').toBe(true);

    shown.value = false;
    await frames();
    shown.value = true;
    await frames();
    expect(isHorizontal(), 'shown again at 650px').toBe(true);
  });

  it('DXStackingTable: rows again after being hidden, at a width in the band', async () => {
    await page.viewport(1280, 900);
    // stackBelow 576 with a 24px band: 590 is in the band.
    const { screen, shown } = renderInToggleableBox(590, () =>
      h(DXStackingTable, {}, () =>
        h('table', { class: 'table' }, [
          h('thead', [h('tr', [h('th', 'Name'), h('th', 'Qty')])]),
          h('tbody', [h('tr', [h('td', 'Flour'), h('td', '2')])]),
        ]),
      ),
    );
    await frames();
    const isStacked = () =>
      screen.container.querySelector('.dx-stacking-table--stacked') !== null;
    expect(isStacked(), 'first render at 590px').toBe(false);

    shown.value = false;
    await frames();
    shown.value = true;
    await frames();
    expect(isStacked(), 'shown again at 590px').toBe(false);
  });

  it('still starts narrow until measured, and still holds the band for a real shrink', async () => {
    await page.viewport(1280, 900);
    // The documented pre-measurement state is unchanged: a container that
    // starts hidden renders stacked and stays so until it has a width.
    const width = ref(700);
    const shown = ref(false);
    const screen = render({
      render: () =>
        h(BApp, {}, () =>
          h('div', { style: { width: `${width.value}px`, display: shown.value ? '' : 'none' } }, [
            h(DXStackingTable, {}, () =>
              h('table', { class: 'table' }, [
                h('thead', [h('tr', [h('th', 'Name')])]),
                h('tbody', [h('tr', [h('td', 'Flour')])]),
              ]),
            ),
          ]),
        ),
    });
    const isStacked = () =>
      screen.container.querySelector('.dx-stacking-table--stacked') !== null;
    await frames();
    expect(isStacked(), 'hidden from the start: unmeasured, stacked').toBe(true);
    shown.value = true;
    await frames();
    expect(isStacked(), 'shown at 700px').toBe(false);

    // A real shrink below the threshold, then back into the band: the band
    // still holds (that is what it is for), since both were measurements.
    width.value = 560;
    await frames();
    expect(isStacked(), 'shrunk to 560px').toBe(true);
    width.value = 590;
    await frames();
    expect(isStacked(), 'grown back to 590px, inside the band').toBe(true);
  });
});

describe('useContainerWidth: "hidden" is judged on the box being observed', () => {
  /*
   * A rendered element with padding but no content has a 0 by 0 content box
   * and a non-zero border box. Observed with `box: 'border-box'` it is
   * visible and 20px wide, not hidden.
   */
  const Probe = defineComponent({
    props: { box: { type: String, required: true } },
    setup(props) {
      const { containerRef, width, hasMeasured } = useContainerWidth({
        box: props.box as 'content-box' | 'border-box',
        threshold: 10,
      });
      return () =>
        h('div', {}, [
          h('div', { ref: containerRef, class: 'probe', style: 'width: 0; height: 0; padding: 10px; box-sizing: content-box' }),
          h('output', { 'data-width': width.value, 'data-measured': String(hasMeasured.value) }),
        ]);
    },
  });

  it('measures an empty padded element observed by its border box', async () => {
    const screen = render(Probe, { props: { box: 'border-box' } });
    await frames();
    const probe = screen.container.querySelector<HTMLElement>('.probe')!;
    expect(probe.getBoundingClientRect().width, 'rendered, 20px border box').toBe(20);
    const output = screen.container.querySelector('output')!;
    expect(output.dataset.measured).toBe('true');
    expect(output.dataset.width).toBe('20');
  });

  it('still treats a display:none element as unmeasured with either box', async () => {
    for (const box of ['border-box', 'content-box']) {
      const screen = render({
        render: () => h('div', { style: 'display: none' }, [h(Probe, { box })]),
      });
      await frames();
      expect(screen.container.querySelector('output')!.dataset.measured, box).toBe('false');
      screen.unmount();
    }
  });
});
