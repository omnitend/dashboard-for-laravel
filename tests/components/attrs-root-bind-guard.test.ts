/**
 * A component whose template binds `$attrs` (or a filtered copy) onto its
 * ROOT must declare `inheritAttrs: false`. Otherwise Vue also falls the
 * attributes through onto that same root and applies them twice. Most of the
 * repeat is invisible (a repeated attribute is merged, the same listener is
 * de-duplicated), but as soon as the root has a class binding of its own,
 * every consumer class token renders twice: DButton did ("btn … my-class
 * my-class", #244), and the 22 base wrappers that had the same pattern were
 * one `:class` away from it.
 *
 * This reads every SFC's source, finds its root (one element, or a
 * v-if/v-else-if/v-else chain of them), and fails for a root that binds
 * attributes without `inheritAttrs: false`. Runtime coverage of the result
 * is in wrapper-attrs-once.test.ts.
 */
import { describe, it, expect } from 'vitest';

const sources = import.meta.glob('../../resources/js/components/**/*.vue', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/**
 * Components allowed to bind attributes on the root with inheritance left
 * on. Empty: every component that binds `$attrs` without `inheritAttrs:
 * false` bound it on its root, and all were fixed. A component that binds
 * on an INNER element and lets the rest fall through to its root (attributes
 * in two places) is not matched by this guard; one deliberately binding on
 * its root with inheritance on would be listed here with the reason.
 */
const ALLOWED: Record<string, string> = {};

/** The top-level template's content (between the column-0 tags). */
function templateOf(source: string): string | null {
  const match = /^<template>\n([\s\S]*?)^<\/template>/m.exec(source);
  return match ? match[1]!.replace(/<!--[\s\S]*?-->/g, '') : null;
}

/** The start tags of the template's top-level elements, quotes respected. */
function topLevelStartTags(template: string): string[] {
  const tags: string[] = [];
  let depth = 0;
  let index = 0;
  while (index < template.length) {
    const open = template.indexOf('<', index);
    if (open === -1) break;
    // Scan the tag to its closing `>`, skipping quoted attribute values.
    let cursor = open + 1;
    let quote: string | null = null;
    while (cursor < template.length) {
      const char = template[cursor]!;
      if (quote !== null) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        break;
      }
      cursor += 1;
    }
    const tag = template.slice(open, cursor + 1);
    const isClosing = tag.startsWith('</');
    const isSelfClosing = tag.endsWith('/>');
    if (isClosing) {
      depth -= 1;
    } else {
      if (depth === 0) tags.push(tag);
      if (!isSelfClosing && !/^<(br|hr|img|input|meta|link)\b/i.test(tag)) depth += 1;
    }
    index = cursor + 1;
  }
  return tags;
}

/** Whether a start tag binds the component's attributes (all or filtered). */
function bindsAttrs(startTag: string): boolean {
  return Array.from(startTag.matchAll(/\bv-bind="([^"]*)"/g)).some(([, expression]) =>
    /\$attrs\b|^\s*attrs\s*$|\(\s*attrs\s*\)|\.\.\.\s*attrs\b/.test(expression!),
  );
}

/** Top-level elements that together are ONE root at runtime. */
function isSingleRoot(tags: string[]): boolean {
  if (tags.length === 1) return true;
  return tags.every((tag, position) =>
    position === 0 ? /\sv-if=/.test(tag) : /\sv-else(-if)?\b/.test(tag),
  );
}

describe('$attrs bound on the root needs inheritAttrs: false', () => {
  it('the scan reads the sources and finds root binds (positive control)', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(80);
    const dbutton = Object.entries(sources).find(([path]) => path.endsWith('/base/DButton.vue'))!;
    const tags = topLevelStartTags(templateOf(dbutton[1])!);
    expect(isSingleRoot(tags)).toBe(true);
    expect(bindsAttrs(tags[0]!)).toBe(true);
    // The guard's own rule on a synthetic component, both ways.
    const bad = '<template>\n  <BCard class="x" v-bind="$attrs" />\n</template>\n<script setup lang="ts">\n</script>\n';
    expect(offenders({ 'Bad.vue': bad })).toEqual(['Bad.vue']);
    const good = bad.replace('</script>', 'defineOptions({ inheritAttrs: false });\n</script>');
    expect(offenders({ 'Good.vue': good })).toEqual([]);
  });

  it('no component binds attributes on its root while inheriting them too', () => {
    expect(offenders(sources)).toEqual([]);
  });

  it('the allow-list names only components that still need it', () => {
    for (const path of Object.keys(ALLOWED)) {
      expect(offenders({ [path]: sources[path] ?? '' }, {}), path).toEqual([path]);
    }
  });
});

function offenders(files: Record<string, string>, allowed: Record<string, string> = ALLOWED): string[] {
  const found: string[] = [];
  for (const [path, source] of Object.entries(files)) {
    if (path in allowed) continue;
    const template = templateOf(source);
    if (template === null) continue;
    const tags = topLevelStartTags(template);
    if (!isSingleRoot(tags) || !tags.some(bindsAttrs)) continue;
    if (/inheritAttrs\s*:\s*false/.test(source)) continue;
    found.push(path);
  }
  return found;
}
