/**
 * Card header/footer caps follow the colour mode (#241).
 *
 * theme.scss used to set a fixed `$card-cap-bg: #f6f8fd`, so under
 * `data-bs-theme="dark"` the header stayed pale while its text turned pale
 * too (about 1.2:1). The cap is now the `--dx-card-cap-bg` token, declared
 * on `:root, [data-bs-theme="light"]` and on `[data-bs-theme="dark"]`, so it
 * follows colour mode on the document AND on a scoped container, either way
 * round.
 *
 * Reads COMPUTED styles from the BUILT dist/style.css (tests/setup.ts):
 * `npm run build:lib` first.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-vue';
import { h } from 'vue';
import DCard from '../../resources/js/components/base/DCard.vue';

type Rgba = [number, number, number, number];

const parseColour = (value: string): Rgba => {
  const parts = value.match(/[\d.]+/g)!.map(Number);
  return [parts[0], parts[1], parts[2], parts[3] ?? 1];
};

const over = (top: Rgba, bottom: Rgba): Rgba => [
  top[0] * top[3] + bottom[0] * (1 - top[3]),
  top[1] * top[3] + bottom[1] * (1 - top[3]),
  top[2] * top[3] + bottom[2] * (1 - top[3]),
  1,
];

const luminance = ([red, green, blue]: Rgba): number => {
  const channel = (value: number) => {
    const normalised = value / 255;
    return normalised <= 0.03928 ? normalised / 12.92 : ((normalised + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
};

const contrast = (foreground: Rgba, background: Rgba): number => {
  const light = Math.max(luminance(foreground), luminance(background));
  const dark = Math.min(luminance(foreground), luminance(background));
  return (light + 0.05) / (dark + 0.05);
};

const LIGHT_CAP = 'rgb(246, 248, 253)'; // #f6f8fd, unchanged in light mode
const DARK_CARD = 'rgb(33, 37, 41)'; // Bootstrap's $body-bg-dark

const themeApplied = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--dx-chart-1').trim() !== '';

/**
 * Renders a card with a header and footer inside the given chain of
 * `data-bs-theme` wrappers (outermost first; `null` = no attribute) and
 * returns what the browser painted for both caps.
 */
const paintedCaps = async (themes: Array<'light' | 'dark' | null>) => {
  const card = () => h(DCard, { header: 'Example heading', footer: 'Example footer' }, () => 'Example content');
  const tree = themes.reduceRight<() => unknown>(
    (inner, theme) => () => h('div', theme ? { 'data-bs-theme': theme } : {}, [inner()]),
    card,
  );
  const screen = render({ render: () => tree() });
  await expect
    .poll(() => screen.container.querySelector('.card-header') !== null && themeApplied())
    .toBe(true);

  const cardElement = screen.container.querySelector('.card') as HTMLElement;
  const cardBackground = parseColour(getComputedStyle(cardElement).backgroundColor);
  const cap = (selector: string) => {
    const element = screen.container.querySelector(selector) as HTMLElement;
    const style = getComputedStyle(element);
    const background = over(parseColour(style.backgroundColor), cardBackground);
    return {
      backgroundColor: style.backgroundColor,
      painted: background,
      contrast: contrast(over(parseColour(style.color), background), background),
    };
  };
  return {
    card: getComputedStyle(cardElement).backgroundColor,
    cardBackground,
    header: cap('.card-header'),
    footer: cap('.card-footer'),
  };
};

describe('card caps follow the colour mode (#241)', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-bs-theme');
  });

  // Sanity check on the helper, so a broken contrast function cannot pass
  // every case: the reported bug's own colours.
  it('the contrast helper scores the reported dark-mode colours as unreadable', () => {
    expect(contrast(parseColour('rgb(222, 226, 230)'), parseColour(LIGHT_CAP))).toBeLessThan(1.5);
  });

  const expectLight = (caps: Awaited<ReturnType<typeof paintedCaps>>) => {
    expect(caps.card).toBe('rgb(255, 255, 255)');
    expect(caps.header.backgroundColor).toBe(LIGHT_CAP);
    expect(caps.footer.backgroundColor).toBe(LIGHT_CAP);
    expect(caps.header.contrast).toBeGreaterThanOrEqual(4.5);
    expect(caps.footer.contrast).toBeGreaterThanOrEqual(4.5);
  };

  const expectDark = (caps: Awaited<ReturnType<typeof paintedCaps>>) => {
    expect(caps.card).toBe(DARK_CARD);
    expect(caps.header.contrast).toBeGreaterThanOrEqual(4.5);
    expect(caps.footer.contrast).toBeGreaterThanOrEqual(4.5);
    // Still a band: the cap is distinguishable from the card body, and
    // darker than the text (not a pale surface).
    expect(caps.header.painted.slice(0, 3)).not.toEqual(caps.cardBackground.slice(0, 3));
    expect(luminance(caps.header.painted)).toBeLessThan(0.05);
  };

  it('light (no colour mode set): the cap is #f6f8fd', async () => {
    expectLight(await paintedCaps([null]));
  });

  it('dark on a scoped container: the cap is dark and the text readable', async () => {
    expectDark(await paintedCaps(['dark']));
  });

  it('dark on the document: the cap is dark and the text readable', async () => {
    document.documentElement.setAttribute('data-bs-theme', 'dark');
    expectDark(await paintedCaps([null]));
  });

  it('a light section inside a dark container gets the light cap back', async () => {
    expectLight(await paintedCaps(['dark', 'light']));
  });

  it('a light section inside a dark document gets the light cap back', async () => {
    document.documentElement.setAttribute('data-bs-theme', 'dark');
    expectLight(await paintedCaps(['light']));
  });

  it('a dark section inside a light section inside a dark container is dark', async () => {
    expectDark(await paintedCaps(['dark', 'light', 'dark']));
  });
});
