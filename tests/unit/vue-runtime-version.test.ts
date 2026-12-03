/**
 * Positive control for the Vue-floor run (#266, `npm run test:vue-floor`).
 *
 * That run aliases `vue` and the @vue runtime packages to the oldest Vue the
 * peer range allows. If the aliasing silently stopped working, every other
 * test would still pass on the dev Vue and the floor run would prove nothing,
 * so this file asserts which runtime the page actually loaded:
 *
 * - in the floor run (`import.meta.env.DX_VUE_FLOOR_VERSION` is defined by
 *   vitest.vue-floor.config.ts), `vue`'s `version` is the floor's, and it is
 *   not the dev install's;
 * - in the normal run, `version` is the dev install's.
 *
 * `version` comes from @vue/runtime-core, so it also proves the runtime-core
 * that `vue` re-exports is the floor's. The package.json imports are by
 * relative path, which the `vue` alias does not touch.
 */
import { describe, expect, it } from 'vitest';
import { createSSRApp, defineComponent, h, ref, version } from 'vue';
import { renderToString } from 'vue/server-renderer';
import devVuePackage from '../../node_modules/vue/package.json';

const floorVersion: string | undefined = import.meta.env.DX_VUE_FLOOR_VERSION;

describe('Vue runtime under test', () => {
  it('is the version this run is meant to test', () => {
    // Visible in the run's output, for the record.
    console.info(`[vue-runtime] vue ${version} (dev install ${devVuePackage.version}, floor ${floorVersion ?? 'not in use'})`);

    if (floorVersion !== undefined) {
      expect(version).toBe(floorVersion);
      expect(version).not.toBe(devVuePackage.version);
    } else {
      expect(version).toBe(devVuePackage.version);
    }
  });

  it('server-renders with the same Vue copy (one runtime in the page)', async () => {
    // Two copies of Vue (a dev server-renderer next to a floor runtime-core)
    // fail here with "Cannot read properties of null (reading 'ce')" or
    // render no reactive state.
    const count = ref(41);
    const app = createSSRApp(defineComponent({ render: () => h('p', `count ${count.value + 1}`) }));
    expect(await renderToString(app)).toBe('<p>count 42</p>');
  });
});
