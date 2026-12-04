import { defineConfig, mergeConfig } from 'vitest/config';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import baseConfig from './vitest.config';

// The whole browser suite against the OLDEST Vue runtime the peer range
// (`vue: ^3.5.13`) allows (#266). Run it with `npm run test:vue-floor`.
//
// Why: 0.49.0 broke every DXSwitch on Vue < 3.5.41 while this suite, on the
// dev Vue, stayed green (#265). Consumers run our dist against whatever Vue
// they have, so the RUNTIME is what must vary here. The compiler does not:
// dist and the test SFCs are still compiled by the dev Vue (through
// @vitejs/plugin-vue), which is exactly a consumer's situation with our dist.
//
// How: `vue-floor` is a dev dependency alias (`npm:vue@3.5.13`, pinned
// EXACT), so npm nests its own @vue/* 3.5.13 packages under
// node_modules/vue-floor/node_modules. Every import of `vue`, `vue/*` and the
// @vue runtime packages (from our code, the tests, bootstrap-vue-next,
// @vue/test-utils, Inertia...) is aliased to that copy, so there is ONE Vue
// runtime in the page and it is the floor. tests/unit/vue-runtime-version.test.ts
// is the positive control: it fails unless the page really runs the floor.
const floorRequire = createRequire(resolve(__dirname, 'node_modules/vue-floor/package.json'));
const floorVersion: string = floorRequire('./package.json').version;

// Runtime-side @vue packages, resolved to the floor's nested copies. The
// compiler packages are deliberately absent except compiler-dom, which
// @vue/test-utils imports at runtime to compile string templates.
const floorVuePackages = [
  'runtime-dom',
  'runtime-core',
  'reactivity',
  'shared',
  'server-renderer',
  'compiler-dom',
];

const floorAliases = [
  // `vue` and `vue/server-renderer` (exact names, so `vue-router`,
  // `vue-chartjs` etc. are untouched). Resolved through vue-floor's own
  // package exports.
  { find: /^vue$/, replacement: 'vue-floor' },
  { find: /^vue\/(server-renderer|package\.json)$/, replacement: 'vue-floor/$1' },
  ...floorVuePackages.map((name) => ({
    find: new RegExp(`^@vue/${name}$`),
    replacement: dirname(floorRequire.resolve(`@vue/${name}/package.json`)),
  })),
];

export default mergeConfig(
  baseConfig,
  defineConfig({
    // Read by the positive control; undefined in the normal run.
    define: {
      'import.meta.env.DX_VUE_FLOOR_VERSION': JSON.stringify(floorVersion),
    },
    resolve: {
      alias: floorAliases,
    },
    // A separate optimiser cache, so switching between this run and the
    // normal one never serves a pre-bundle built against the other Vue.
    cacheDir: 'node_modules/.vite-vue-floor',
  }),
);
