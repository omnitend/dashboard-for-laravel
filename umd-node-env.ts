import MagicString from 'magic-string';
import type { Plugin } from 'vite';

const NODE_ENV_REFERENCE = /\bprocess\.env\.NODE_ENV\b/g;
// Any way of reaching `process.env`: `.env`, `?.env`, `["env"]`.
const ANY_PROCESS_ENV_REFERENCE = /\bprocess\s*(?:\?\.|\.|\[)\s*['"]?env\b/;

/**
 * Replaces `process.env.NODE_ENV` with `"production"` in the UMD output only
 * (#271). Shared by vite.config.ts and vite.config.charts.ts.
 *
 * Bundled dependencies (bootstrap-vue-next's console helper) read
 * `process.env.NODE_ENV`. The UMD build is for a plain `<script>` tag, where
 * nothing defines `process`, so the bundle threw "process is not defined" at
 * load.
 *
 * Why not Vite's `define`: it applies to every format, and the ES build is
 * consumed by bundlers, which replace `process.env.NODE_ENV` with the
 * consumer's own mode. Baking "production" into the ES build would strip
 * bootstrap-vue-next's dev warnings from every consumer's dev server. So the
 * ES output keeps the reference, byte for byte, and only UMD is rewritten.
 *
 * Any other `process.env` read left in the UMD output fails the build, since
 * it would throw in a browser the same way.
 */
export function umdNodeEnv(): Plugin {
  return {
    name: 'dx-umd-node-env',
    apply: 'build',
    renderChunk(code, chunk, outputOptions) {
      if (outputOptions.format !== 'umd') {
        return null;
      }

      const output = new MagicString(code);
      for (const match of code.matchAll(NODE_ENV_REFERENCE)) {
        output.overwrite(match.index, match.index + match[0].length, '"production"');
      }

      const rewritten = output.toString();
      if (ANY_PROCESS_ENV_REFERENCE.test(rewritten)) {
        this.error(
          `${chunk.fileName}: a process.env reference other than NODE_ENV is left in the UMD output; ` +
            'it would throw "process is not defined" in a browser (#271). The check is textual, ' +
            'so the match may be inside a string or comment: read the match before changing the build.',
        );
      }

      if (!output.hasChanged()) {
        return null;
      }
      return { code: rewritten, map: output.generateMap({ hires: true }) };
    },
  };
}
