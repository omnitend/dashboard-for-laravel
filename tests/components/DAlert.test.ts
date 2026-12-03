import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import { h } from 'vue';
import DAlert from '../../resources/js/components/base/DAlert.vue';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/*
 * DAlert defaults `modelValue` to `true` (#144) — bvn's BAlert defaults it to
 * `false`. BAlert keeps the `.alert` element in the DOM either way and toggles
 * the `.show` class, so presence proves nothing: assert VISIBILITY. Against the
 * pre-fix wrapper (default false) the first test goes red — a bare alert renders
 * `.fade` without `.show` and `checkVisibility()` is false.
 */
describe('DAlert default visibility (#144)', () => {
  it('renders visible by default with no model-value', async () => {
    const screen = render(DAlert, {
      props: { variant: 'info' },
      slots: { default: () => 'Heads up' },
    });
    await flush();

    const alert = screen.container.querySelector('.alert') as HTMLElement;
    expect(alert).not.toBeNull();
    expect(alert.checkVisibility()).toBe(true);
    expect(alert.classList.contains('show')).toBe(true);
    expect(alert.textContent).toContain('Heads up');
  });

  it('stays hidden when model-value is explicitly false', async () => {
    const screen = render(DAlert, {
      props: { variant: 'info', modelValue: false },
      slots: { default: () => 'Should not show' },
    });
    await flush();

    const alert = screen.container.querySelector('.alert') as HTMLElement;
    expect(alert.checkVisibility()).toBe(false);
    expect(alert.classList.contains('show')).toBe(false);
  });

  it('forwards update:modelValue so v-model dismissal still round-trips', async () => {
    // The wrapper leaves `emits` undeclared, so the listener flows through
    // $attrs to BAlert. Dismissing must call it with false.
    let dismissedTo: unknown = 'unset';
    const screen = render(DAlert, {
      props: {
        variant: 'success',
        dismissible: true,
        modelValue: true,
        'onUpdate:modelValue': (value: boolean) => {
          dismissedTo = value;
        },
      },
      slots: { default: () => 'Dismiss me' },
    });
    await flush();

    const closeButton = screen.container.querySelector('.btn-close') as HTMLElement;
    expect(closeButton).not.toBeNull();
    closeButton.click();
    await flush();

    expect(dismissedTo).toBe(false);
  });
});

/*
 * #226. bvn's BAlert hard-codes `tabindex="0"` on its root, so every static
 * notice was a Tab stop. DAlert renders no tabindex unless the consumer gives
 * one. Each test first proves the `.alert` rendered (so an absence check can't
 * pass on a missing element), and the explicit "-1"/"0" cases prove a
 * consumer's value still reaches the root.
 */
describe('DAlert tab order (#226)', () => {
  // vitest-browser-vue stubs <Transition>, and BAlert's root IS a Transition:
  // under the stub, fallthrough attrs land on <transition-stub>, not on the
  // `.alert` div. Real transitions put them where a consumer's app does.
  const realTransitions = { global: { stubs: { transition: false, 'transition-group': false } } };

  const renderAlert = async (extraProps: Record<string, unknown> = {}) => {
    const screen = render(DAlert, {
      props: { variant: 'info', ...extraProps },
      slots: { default: () => 'Informational note' },
      ...realTransitions,
    });
    await flush();
    const alert = screen.container.querySelector('.alert') as HTMLElement | null;
    expect(alert).not.toBeNull();
    expect(alert!.textContent).toContain('Informational note');
    return alert as HTMLElement;
  };

  it('renders no tabindex by default, so the alert is not a Tab stop', async () => {
    const alert = await renderAlert();
    expect(alert.hasAttribute('tabindex')).toBe(false);
    expect(alert.tabIndex).toBe(-1);
  });

  it('keeps a consumer tabindex of -1 (focusable from script, not a Tab stop)', async () => {
    const alert = await renderAlert({ tabindex: '-1' });
    expect(alert.getAttribute('tabindex')).toBe('-1');
    alert.focus();
    expect(document.activeElement).toBe(alert);
  });

  it('keeps a consumer tabindex of 0', async () => {
    const alert = await renderAlert({ tabindex: '0' });
    expect(alert.getAttribute('tabindex')).toBe('0');
  });

  it('is skipped when tabbing from a button before it to a button after it', async () => {
    const screen = render({
      render: () =>
        h('div', [
          h('button', { id: 'tab-before' }, 'Before'),
          h(DAlert, { variant: 'warning', dismissible: true }, () => 'Static warning'),
          h('button', { id: 'tab-after' }, 'After'),
        ]),
    }, realTransitions);
    await flush();
    const alert = screen.container.querySelector('.alert') as HTMLElement;
    expect(alert.checkVisibility()).toBe(true);

    (screen.container.querySelector('#tab-before') as HTMLElement).focus();
    await userEvent.tab();
    // The alert's own close button is still reachable: only the box is skipped.
    expect(document.activeElement?.classList.contains('btn-close')).toBe(true);
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('tab-after');
  });

  it('still dismisses through its close button with no tabindex', async () => {
    let dismissedTo: unknown = 'unset';
    await renderAlert({
      dismissible: true,
      'onUpdate:modelValue': (value: boolean) => {
        dismissedTo = value;
      },
    });
    const closeButton = document.querySelector('.alert .btn-close') as HTMLElement;
    closeButton.click();
    await flush();
    expect(dismissedTo).toBe(false);
  });
});
