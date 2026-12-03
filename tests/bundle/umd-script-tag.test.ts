import { describe, it, expect, afterEach } from 'vitest';
// Tests run in a real browser, so the built artefacts come in through Vite
// `?raw` rather than node:fs (see icon-font.test.ts).
import umdSource from '../../dist/dashboard-for-laravel.umd.cjs?raw';
import chartsUmdSource from '../../dist/charts.umd.cjs?raw';
import vueGlobalSource from '../../node_modules/vue/dist/vue.global.prod.js?raw';

/**
 * #271. The UMD build is for a plain `<script>` tag, where nothing defines
 * `process`. bootstrap-vue-next's console helper reads
 * `process.env.NODE_ENV`, which survived into the bundle, so loading it threw
 * "process is not defined" and `window.DashboardForLaravel` never got its
 * exports. The build now replaces it in the UMD outputs only (see
 * umd-node-env.ts at the repo root).
 *
 * The page is a fresh same-origin iframe: the test runner's own window may
 * have a `process` shim, and an iframe has its own globals. Scripts are added
 * as DOM elements with `.text`, never through srcdoc HTML, so nothing in the
 * bundle has to survive the HTML parser.
 */

const createdFrames: HTMLIFrameElement[] = [];

afterEach(() => {
  createdFrames.splice(0).forEach((frame) => frame.remove());
});

interface ScriptPage {
  frameWindow: Window & Record<string, any>;
  frameDocument: Document;
  errors: string[];
}

function createScriptPage(options: { defineProcess: boolean }): ScriptPage {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  createdFrames.push(frame);

  const frameWindow = frame.contentWindow as Window & Record<string, any>;
  const frameDocument = frame.contentDocument!;
  frameDocument.open();
  frameDocument.write('<!DOCTYPE html><html><head></head><body><div id="app"></div></body></html>');
  frameDocument.close();

  const errors: string[] = [];
  frameWindow.addEventListener('error', (event: ErrorEvent) => {
    errors.push(String(event.error?.message ?? event.message));
  });

  if (options.defineProcess) {
    frameWindow.process = { env: { NODE_ENV: 'production' } };
  }

  return { frameWindow, frameDocument, errors };
}

function runScript(page: ScriptPage, source: string): void {
  const script = page.frameDocument.createElement('script');
  script.text = source;
  page.frameDocument.head.appendChild(script);
}

function loadLibrary(page: ScriptPage): void {
  runScript(page, vueGlobalSource);
  // The UMD reads `@inertiajs/vue3` from `window.Inertia`; a stub is enough
  // to load it and mount a component that does not use Inertia.
  runScript(page, 'window.Inertia = {};');
  runScript(page, umdSource);
}

function mountButton(page: ScriptPage): HTMLButtonElement | null {
  runScript(
    page,
    `Vue.createApp({
      render: () => Vue.h(DashboardForLaravel.DButton, { variant: 'primary' }, () => 'Save'),
    }).mount('#app');`,
  );
  return page.frameDocument.querySelector<HTMLButtonElement>('#app button');
}

describe('UMD build loads from a plain <script> tag (#271)', () => {
  it('loads and mounts DButton in a page with no process global', () => {
    const page = createScriptPage({ defineProcess: false });
    // The precondition the whole test rests on.
    expect(page.frameWindow.eval('typeof process')).toBe('undefined');

    loadLibrary(page);
    expect(page.errors).toEqual([]);
    expect(typeof page.frameWindow.DashboardForLaravel?.DButton).toBe('object');

    const button = mountButton(page);
    expect(page.errors).toEqual([]);
    expect(button).not.toBeNull();
    expect(button!.textContent?.trim()).toBe('Save');
    expect(button!.classList.contains('btn-primary')).toBe(true);
  });

  it('control: the same harness mounts DButton when process is defined', () => {
    // Proves the harness itself works (Vue global, Inertia stub, mount
    // script), so a failure above is about `process`, not the page.
    const page = createScriptPage({ defineProcess: true });
    loadLibrary(page);
    const button = mountButton(page);
    expect(page.errors).toEqual([]);
    expect(button?.textContent?.trim()).toBe('Save');
  });

  it('control: the harness reports a script error', () => {
    // An absence-of-errors check is only meaningful if errors are caught.
    const page = createScriptPage({ defineProcess: false });
    runScript(page, 'process.env.NODE_ENV;');
    expect(page.errors).toEqual([expect.stringContaining('process is not defined')]);
  });
});

describe('UMD outputs reference no process global (#271)', () => {
  it.each([
    ['dashboard-for-laravel.umd.cjs', umdSource],
    ['charts.umd.cjs', chartsUmdSource],
  ])('%s has no process.env', (_fileName, source) => {
    expect(source.length).toBeGreaterThan(1000);
    // A boolean, so a failure does not print the whole bundle.
    const processEnvReferences = source.match(/\bprocess\s*(?:\?\.|\.|\[)\s*['"]?env\b/g) ?? [];
    expect(processEnvReferences).toEqual([]);
  });
});
