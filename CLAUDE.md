# Laravel Dashboard - Claude Code Instructions

## Project Overview

This is **@omnitend/dashboard-for-laravel**, a reusable full-stack component library for building Laravel dashboards with Vue 3, Inertia.js, and Bootstrap Vue Next.

**Package Type**: Dual package (NPM + Composer)
**NPM Package**: `@omnitend/dashboard-for-laravel`
**Composer Package**: `omnitend/dashboard-for-laravel`

## Purpose

This library provides:
1. **Vue 3 Components** - Reusable dashboard UI components
2. **D* Wrapper Components** - Type-safe wrappers around Bootstrap Vue Next (60 base components)
3. **DX* Extended Components** - Complex dashboard layouts, forms, tables, stat cards, and charts (20 on the main entry, plus 3 charts)
4. **Form System** - Type-safe form handling with validation
5. **Composables** - Reusable Vue composition functions
6. **Theme** - Bootstrap 5 custom SCSS theme
7. **PHP Utilities** - Laravel helpers for API responses and form requests

**Total: 80 components on the main entry** (60 base + 20 extended), plus the 3
chart components on `/charts`. Counted from the `D*`/`DX*` exports in
`resources/js/index.ts` (2026-11-22, after DApp);
the base count matches the 60 files in `components/base`.

> **Chart components ship from a separate entry** (`#142`): `DXBarChart`,
> `DXLineChart`, `DXDoughnutChart` are exported from
> `@omnitend/dashboard-for-laravel/charts` (built by `vite.config.charts.ts` into
> `dist/charts.*`), NOT the main entry — so `chart.js`/`vue-chartjs` stay
> genuinely optional peers (the main bundle has zero references to them, guarded
> by `tests/bundle/chart-optional-peer.test.ts`). Their `.dx-chart` container
> style is global in `theme.scss`, so the charts entry ships no CSS.

## Project Structure

```
dashboard-for-laravel/
├── src/                                    # PHP source code (Composer)
│   ├── Http/
│   │   ├── Requests/BaseFormRequest.php
│   │   └── Resources/PaginatedResource.php
│   ├── Traits/HasApiResponses.php
│   └── LaravelDashboardServiceProvider.php
├── resources/
│   ├── js/
│   │   ├── components/
│   │   │   ├── base/                      # D* wrapper components
│   │   │       ├── DButton.vue
│   │   │       ├── DCard.vue
│   │   │       ├── DTable.vue
│   │   │       ├── DDropdown.vue
│   │   │       ├── DAlert.vue
│   │   │       ├── DContainer.vue
│   │   │       ├── DRow.vue
│   │   │       ├── DCol.vue
│   │   │       ├── DFormGroup.vue
│   │   │       ├── DFormInput.vue
│   │   │       ├── DFormSelect.vue
│   │   │       ├── DFormTextarea.vue
│   │   │       ├── DFormCheckbox.vue
│   │   │       ├── DPagination.vue
│   │   │       ├── DBadge.vue
│   │   │       ├── DSpinner.vue
│   │   │       └── DNavItem.vue
│   │   ├── composables/
│   │   │   └── useForm.ts                 # Form handling composable
│   │   └── types/                         # TypeScript type definitions
│   └── css/
│       └── theme.scss                     # Bootstrap 5 custom theme
├── dist/                                   # Built package (generated)
│   ├── dashboard-for-laravel.js           # ES module
│   ├── dashboard-for-laravel.umd.cjs      # UMD module
│   ├── style.css                          # Compiled CSS
│   └── index.d.ts                         # TypeScript declarations
├── package.json                            # NPM package definition
├── composer.json                           # Composer package definition
├── vite.config.ts                         # Vite build configuration
├── tsconfig.json                          # TypeScript configuration
└── README.md                              # Package documentation
```

## Development

### Building the Package

```bash
# Build once (creates dist/ folder)
npm run build

# Watch mode (rebuilds on file changes)
npm run dev

# Type checking only
npm run typecheck
```

### Testing

The project uses **Vitest Browser Mode** for component testing with visual output.

**Running Tests:**
```bash
# Run tests in browser (visual mode, window opens)
npm test

# Run tests with Vitest UI (web-based test runner)
npm run test:ui

# Run tests headless (for CI)
npm run test:headless
```

**Test Structure:**
```
tests/
├── components/           # Component tests
│   └── DXTable.test.ts  # Example: DXTable tests
├── fixtures/            # Test data
│   └── tableData.ts     # Table test fixtures
└── setup.ts             # Test environment setup
```

**Writing Tests:**

Tests use `vitest-browser-vue` for rendering components in a real browser:

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from 'vitest-browser-vue';
import { userEvent } from 'vitest/browser';
import DXTable from '../../resources/js/components/extended/DXTable.vue';

describe('DXTable', () => {
  it('renders table with data', async () => {
    const { container } = render(DXTable, {
      props: {
        title: 'Customers',
        items: customerData,
        fields: customerFields,
        pagination: paginationData,
      },
    });

    // Visual: Component renders in browser window
    // Programmatic: Assert data is correct
    const title = await screen.getByText('Customers');
    expect(title).toBeInTheDocument();

    const rows = container.querySelectorAll('tbody tr');
    expect(rows.length).toBe(5);
  });

  it('handles pagination clicks', async () => {
    const { emitted } = render(DXTable, {
      props: {
        items: data,
        fields: fields,
        pagination: { currentPage: 1, perPage: 10, total: 25 },
      },
    });

    // Visual: See pagination in browser
    // Programmatic: Test interaction
    const page2 = await screen.getByRole('button', { name: '2' });
    await userEvent.click(page2);

    expect(emitted()['page-change'][0]).toEqual([2]);
  });
});
```

**Benefits of Browser Mode:**
- **Visual feedback:** See components rendered in real browser
- **Programmatic assertions:** Full testing-library API
- **Real browser environment:** No JSDOM limitations
- **Interactive debugging:** Can interact with components during test runs
- **Fast HMR:** Changes to tests reload instantly

**Test Fixtures:**

Create reusable test data in `tests/fixtures/`:

```typescript
export const customerData = [
  { id: 1, name: 'John Smith', email: 'john@example.com' },
  // ... more test data
];

export const customerFields = [
  { key: 'id', label: 'ID', sortable: true },
  { key: 'name', label: 'Name', sortable: true },
];
```

### Using in Local Projects

When developing this library alongside consuming apps:

**Option 1: npm link**
```bash
# In dashboard-for-laravel/
npm run build  # or npm run dev for watch mode
npm link

# In your consuming app
npm link @omnitend/dashboard-for-laravel
```

**Option 2: File reference**
In the consuming app's package.json:
```json
{
  "dependencies": {
    "@omnitend/dashboard-for-laravel": "file:../dashboard-for-laravel"
  }
}
```

### Documentation Development

The documentation site imports from the **built package** using `npm link`:

**Setup:**
```bash
# In root directory
npm run build  # Build the package
npm link       # Create global symlink

# In docs directory (already configured)
cd docs
npm link @omnitend/dashboard-for-laravel
```

**How it works:**
- Docs import from `@omnitend/dashboard-for-laravel` (the package)
- `npm link` creates a symlink: `docs/node_modules/@omnitend/dashboard-for-laravel` → root
- Changes require rebuilding: `npm run build` (or `npm run dev` for watch mode)
- This ensures docs consume the library exactly like end users would

**Important:**
- Docs should NEVER import from `../../../resources/js` directly
- All imports must be from `@omnitend/dashboard-for-laravel`
- This prevents module resolution issues and matches real-world usage
- Components in the package must include SSR guards for browser-only APIs (localStorage, document)

## Component Guidelines

### D* Wrapper Components

All Bootstrap Vue Next components should be wrapped in D* components, including child components (DAccordionItem, DCarouselSlide, DListGroupItem, DTab, etc.):

**Purpose:**
- Provide consistent API across projects
- Add type safety
- Allow customisation without modifying Bootstrap Vue Next
- Enable proper slot forwarding

**Exceptions & API divergences:** A few components can't be wrapped — e.g.
`DCarousel`/`DCarouselSlide` are raw re-exports of the bvn components because
`BCarousel` registers slides by scanning slot vnodes for the slide component
type, which a wrapper in between breaks. Where a wrapper *intentionally
diverges* from the underlying bvn API (e.g. shielding a changed signature so
consumers don't have to migrate on a bvn bump), record it in
[`DIVERGENCES.md`](./DIVERGENCES.md) and keep that ledger up to date whenever
you add or remove a shield. The plan is to converge on bvn's API in a future
major with a codemod-based migration path.

**Example - DDropdown.vue:**
```vue
<template>
  <BDropdown v-bind="$attrs">
    <!-- Dynamically pass through all named slots -->
    <template v-for="(_, name) in $slots" :key="name" #[name]>
      <slot :name="name" />
    </template>
  </BDropdown>
</template>

<script setup lang="ts">
import { BDropdown } from 'bootstrap-vue-next';

defineOptions({
  inheritAttrs: false,
});
</script>
```

**Key Patterns:**
1. **Dynamic slot forwarding**: Use `v-for="(_, name) in $slots"` to forward all slots
2. **Attribute inheritance**: Use `v-bind="$attrs"` to pass through all props
3. **inheritAttrs: false**: Prevent automatic attribute inheritance for better control. Required whenever the root binds `$attrs` (otherwise Vue applies them twice, doubling class tokens once the root has a class of its own, as DButton did); `tests/components/attrs-root-bind-guard.test.ts` fails on any SFC that forgets it.

### DXDashboardSidebar

**Purpose**: Responsive collapsible sidebar with navigation

**Features:**
- Collapsible (hamburger icon toggle)
- Configurable collapsed/expanded widths
- Backend-driven navigation (array of nav items)
- Brand/logo slot
- Custom link rendering via slots
- Active state management

**Props:**
```typescript
interface Props {
  navigation?: NavigationItem[];
  user?: { name: string; email: string } | null;
  collapsedWidth?: string;    // Default: '70px'
  expandedWidth?: string;     // Default: '240px'
}

interface NavigationItem {
  label: string;
  href: string;
  icon?: string;              // Icon identifier (e.g., 'bi:house-door')
  divider?: boolean;
}
```

**Slots:**
- `#brand="{ collapsed }"` - Custom brand/logo content
- `#link="{ item, isActive, collapsed }"` - Custom link rendering

**Variants (`variant` / DXDashboard `sidebarVariant`):** `light` (default,
legacy Omni Tend look, Poppins) and `dark` (the old navy rail). ALL colours,
the typeface and weights are `--dx-sidebar-*` tokens in theme.scss: light on
`:root`, dark on `.dashboard-sidebar--dark`, where the typeface and link
size/weight are `initial` so those declarations fall back to inheriting, as
before the tokens. Keep colours out of the scoped block (it lands AFTER the
theme in dist/style.css, so a scoped colour beats the token rule); light
geometry uses `aside.dashboard-sidebar--light ...` to outrank scoped padding.
Group headers carry no `px-2`/`mb-2`/`fw-semibold` utilities on purpose (their
`!important` would block the light pills). The dark variant is checked
byte-identical against the pre-variant build; pinned by
`tests/components/DXDashboardSidebar.variant.test.ts` (rendered styles, token
rebrand, WCAG contrast of the light defaults).

**On phones (below `sm`, 576px):** inside DXDashboard the open sidebar is a
full-screen menu (theme.scss, `aside.dashboard-sidebar--phone-menu`), not a
rail. DXDashboard sets the sidebar's `phoneMenu` prop; a STANDALONE sidebar
(no `phoneMenu`) keeps its rail and renders no close button, because nothing
would answer `close`/Escape. The width is read at runtime from
`--dx-dashboard-phone-max-width` (theme.scss publishes `breakpoint-max(sm)`;
575.98px fallback), so a custom `$grid-breakpoints` moves JS and CSS together.
It is re-read on every phone check (setup, mount, toggle, close, Escape), so a
theme stylesheet that loads after mount still applies.
There DXDashboard: always starts closed, never reads or writes `storageKey`
(that is the DESKTOP preference: consumer apps navigate with full page loads,
and restoring it on a phone reopened the menu over every page), closes on a
followed link anywhere in the sidebar (nav, `brand`, `footer`; the sidebar's
`navigate` event, delegated from the `<aside>`, cancelled clicks too because
Inertia's `<Link>` cancels), on Escape and from the header's close button.
Opening moves focus to the close button and makes the navbar and page
(`.dashboard-content`) `inert`, which is the whole focus containment: there is
deliberately NO keydown Tab trap (a hand-written one broke Tab inside a modal
opened from the menu and mis-read `tabindex="-1"` links), so Tab cycles the
sidebar and the browser chrome like a native modal `<dialog>`, and teleported
modals are unaffected. Closing returns focus to the navbar toggle (which
carries `aria-expanded`/`aria-controls`). It holds `dx-dashboard-menu-open` on
`<html>` through a per-owner lock (`utils/pageScrollLock.ts`) so several
dashboards and `<KeepAlive>` deactivation (which closes the menu) cannot leave
or steal the lock. **SSR:** the first render uses the server's state
(`defaultHidden()`) on the client too and applies the client state on mount, so
hydration matches; the sidebar's open class waits for mount, so server markup
never paints an open menu on a phone. The vitest window defaults to 414px, i.e.
a phone: a test of the rail's own defaults must set a desktop
`page.viewport`. Pinned by `tests/components/DXDashboard.phone.test.ts` and
`DXDashboard.phone-menu.test.ts` (SSR via `vue/server-renderer`: the first run
after Vite discovers it can fail with "reading 'ce'" from a stale dep
optimisation; re-run).

**Desktop default (#217):** with nothing stored under `storageKey`, the
desktop sidebar starts OPEN for every DXDashboard, with or without
`dashboardId`; `defaultSidebarHidden` flips that. This is `defaultHidden()`,
so also the server's render; a stored value wins; phones always start
closed. The docs site's global dashboard sets `default-sidebar-hidden`
because its layout CSS hides `.dashboard-sidebar` unless `<html>` has
`sidebar-visible`, which its pre-paint script adds only for a stored
`'false'`. Pinned by `tests/components/DXDashboard.default-open.test.ts`.

DModal is likewise full screen below `sm` by default (`fullscreen="sm"`),
except `size="sm"`; an explicit `fullscreen` wins because the template binds
`$attrs` onto BModal after its own bindings.

**Styling Notes:**
- Uses CSS variables for colours (`var(--bs-dark)`, `var(--bs-nav-link-color)`)
- Separator line: `rgba(255, 255, 255, 0.1)` for subtlety
- Smooth transitions on collapse/expand

**Generic (`TNavigation`).** DXDashboardSidebar and DXDashboard are
`generic="TNavigation extends Navigation = Navigation"` with `navigation:
TNavigation`; the `link`/`sidebar-link` item is `NavigationItemOf<TNavigation>`,
so an app's extra item keys are typed and typos error. Generic over the
NAVIGATION, not the item: TS infers `any` only for a parameter that is the
prop's whole type, so generic over the item an `any` navigation rejected the
app's keys. Consequences: `InstanceType<typeof DXDashboard…>` does not compile,
and a template ref to either component carries ONLY the exposed members (no
`$el`/`$props`), so both expose `el` (root element; DXDashboard also
`toggleSidebar`/`sidebarHidden`). Consumers type refs with `useTemplateRef` (or
`ComponentExposed`, which needs `vue-component-type-helpers`). DXDashboard reads
its sidebar through `useTemplateRef` + `el`, so dropping the sidebar's expose
fails vue-tsc; `tests/types/DXDashboardRefs.fixture.vue` pins the consumer
side. A local `interface Props` breaks the d.ts build (TS4082), so props are
declared inline; docgen shows the prop type as `TNavigation` (#222).

### DFormFile

Wraps bvn's BFormFile, which renders the state class on `.b-form-file-control`
deep inside its root and sends every attr except `class`/`style`/`title` to a
hidden aria-hidden `input[type=file]`. So a sibling feedback is shown by a
`:has()` rule on `.b-form-file-root` in theme.scss, and `@focus`/`@blur` never
fire. Two behaviours of its own: DIVERGENCES #7, a model that becomes `null`
or `[]` empties the native input directly (bvn leaves it holding the files;
not via `reset()`, which echoed an extra `update:modelValue(null)`); and #8,
a disabled DFormFile ignores drops (bvn's drop handler checks only `noDrop`):
capture-phase drag listeners on BFormFile's root stop the events while the
native input is `:disabled` (the prop and the fieldset case alike; useDropZone listens on the inner
`.b-form-file-wrapper`, so root capture runs first). `dragleave` must be
blocked too, or useDropZone's counter drifts and the overlay sticks. BFormFile never injects the form group's state or disabled,
and bvn does not export `formGroupKey` publicly, so group state is documented,
not inherited. Drag colours use `--dx-form-file-drag-color`. Pinned by
`tests/components/DFormFile.test.ts`. A drag test must wait a tick after mount
before dispatching `dragenter`, or useDropZone's listeners are not attached.

### DXDashboardNavbar

**Purpose**: Top navigation bar with user dropdown

**Features:**
- User avatar with initial (circular)
- Dropdown menu (Settings, Log out)
- Customisable via slots

**Props:**
```typescript
interface Props {
  user?: { name: string; email: string } | null;
  pageTitle?: string;                       // Default: ''
  searchAlign?: 'start' | 'center';         // Default: 'start'
  actionsOnMobile?: 'wrap' | 'hide';        // Default: 'wrap' — what the actions slot does below `md`
}
```

**Slots:**
- `#user-icon="{ initial, user }"` - Custom user icon/avatar; defaults to `DXUserAvatar`
- `#user-menu-items="{ user }"` - Dropdown items (consumers pass DDropdownItem, incl. their own log-out link)

### DXUserAvatar

**Purpose**: The circular avatar (initial on a disc) in the navbar's user menu,
with an optional notification dot. Props: `user`, `initial`, `badge`,
`badgeVariant`, `badgeLabel`.

It is a *separate component* rather than markup inside `DXDashboardNavbar`
because the `user-icon` slot is one consumers **decorate** (add an unread dot,
wrap it in a link) rather than replace — and the navbar's styles are scoped, so
slot content compiled in the consumer's scope can never reuse them. Without the
component, every override starts by re-implementing the avatar's CSS, which then
drifts from the theme (#98).

**Generalise from this**: any slot whose default content consumers are expected
to decorate should have that default available as an exported component. A
scoped style block plus a slot is a trap — the slot content can't see the styles.

Its disc keeps the class **`.user-avatar`** (not a `dx-`-prefixed name) because
that is the documented theming hook in `docs/src/pages/guide/theming.md` —
renaming it would silently break consumer overrides.

### DXStackingTable

**Purpose**: wraps a consumer's own `<table>` (direct child) and turns each
body row into a card when the WRAPPER is narrower than `stackBelow` (576),
via `useContainerWidth` with DXForm's 24px hysteresis. Stacked until measured
(DXForm's choice). All styling is global in theme.scss under
`.dx-stacking-table--stacked > table` (slot content can't see scoped styles).
Labels are derived from a column map of the whole `thead` (each column
takes the lowest header cell over it; `rowspan`/`colspan` followed, body rows
too) and written by a MutationObserver (which also watches `class`/`aria-hidden`,
acting on those only inside the thead) to `data-dx-stack-label` (never to the consumer's
`data-label`, which wins in CSS); `colspan` cells get none, and an empty
unlabelled cell gets `data-dx-stack-empty` (hidden). Opt-outs:
`.dx-stack-span`, `.dx-stack-hide`, row `.dx-stack-continue` (joins the
previous card through `:has(+ …)`); `.dx-stack-hide` is EXCLUDED from the
labelled-cell `display:flex` selector, which out-ranks the hide rule. Card lines use a fixed label column
(`--dx-stacking-table-label-width`, read with a fallback and never declared,
so an ancestor's value isn't shadowed; default `clamp(5rem, 33%, 10rem)`);
non-button content is `flex: 1 1 0` and `text-align: start !important`
beats a cell's `.text-end`, so controls and values share one left edge. Pinned by
`tests/components/DXStackingTable.test.ts`, which reads the BUILT CSS:
rebuild before running it after a theme change.

### DXStatCard value sizing (#213)

FIT TO CONTENT: a numeric value (a number, or a string with no letters) is
1.75rem unless it overflows `.dx-stat-card__value-box`, then the largest size
on a 0.25px grid at which it fits, down to the 1.125rem floor (below that it
overflows into the padding on one line). The fit lives in
`utils/statCardFit.ts` (internal; a second `<script>` block in the SFC hit
TS4082). It MEASURES AND CHECKS: each candidate is written as
`--dx-stat-card-fit-size` (`style.setProperty`, never a Vue style binding, so
a re-render never clears it) and the value's real width at `width:
max-content` is compared with the box. Order: 1.75rem, the proportional
estimate, then bisection, keeping the largest size that fitted and the
smallest that overflowed, so the result fits by construction. NEVER assume
width is proportional to size: Linux Chromium (CI) rounds glyph advances per
size (width rises in steps of up to 12px), and slot content can have fixed-px
parts. All cards share one queue, flushed in rounds of write-all / read-all
(at most 8 rounds; a short value takes one). Triggers: mount (microtask, so a
client mount is fitted before first paint); box resize (ResizeObserver, refit
in the NEXT FRAME: a fit inside the delivery changes the box's height and
raises "ResizeObserver loop completed"; width-unchanged entries, and all
entries for text values, are ignored); value/slot changes (MutationObserver,
ignoring the fit's own `style` writes); `onActivated` (KeepAlive); web font
loads (one shared `loadingdone` listener attached at the first registration,
so it hears a load already under way; no `fonts.ready` fallback). A flush that
finds a target detached sets its `fittedBoxWidth` to -1, so the resize entry
on its return refits. `fittedBoxWidth` is the box's COMPUTED width (layout px,
what the ResizeObserver reports), not its rect (transformed px): under a
`transform: scale()` ancestor the two differ and every fit refitted itself. Text values are never fitted (1.75rem; they wrap). The CSS baseline before the fit
(SSR, no JS) is the width-driven clamp `1.125rem + (100cqi - 8rem) *
0.2128` inside `@supports (width: 1cqi)`: with the `var()` the declaration
is valid at parse time, so without container units a cqi fallback would be
invalid at computed time and drop to the body size; `@supports` leaves those
browsers on the flat `var(--dx-stat-card-fit-size, 1.75rem)`. The box wraps
the VALUE only, never the card root, and keeps
`contain-intrinsic-inline-size: 8rem`, so a content-sized card is 178px
wide. `overflow-wrap: normal` is on `--numeric` only. Measured limits are in
DXStatCard.mdx. Pinned by `DXStatCard-Fit.test.ts` (reads the built
component; fails on any window or console error), whose assertions are
metric-independent: one line, no overflow above the floor, and below 1.75rem
one step (0.25px) larger would overflow. Run it in Linux Chromium too
(`npm run test:linux -- tests/components/DXStatCard-Fit.test.ts`).

**Tabular figures (#215):** `.dx-tabular`, DXTable's `tabular` field option,
the stat value and `.dx-currency-input > .form-control` all set
`font-family: var(--dx-font-family-figures), <surrounding face>` plus
`tabular-nums`. Maven Pro and Poppins have NO `tnum` feature, so
`tabular-nums` alone did nothing (52.64px vs 74.59px for "1111"/"0000" at
28px/700); the digits now come from the bundled DX Figures face (IBM Plex
Sans digits, see "Typefaces"). The stat value's rule is scoped in
DXStatCard.vue, the others are global in theme.scss. Pinned by
`tabular-figures.test.ts` ("1111" == "0000" within 0.05px in `.dx-tabular`
at 400/500/600/700, the stat value and the currency input, against the BUILT
CSS, with a Maven Pro positive control; `£`/letters unchanged; headings;
the `initial` opt-out). Plex's figures have the same advance at every
weight, so the 600 face is proven by LOAD STATE (`theme-fonts.test.ts`: a lone
`fw-semibold` run loads 600 and not 700), not by width. In or on
`code`/`kbd`/`samp`/`pre` the fallback is `--bs-font-monospace`. The heading
and mono context rules use `:where()`, so they match `.dx-tabular`'s
specificity and win by source order (mono last: code in a heading stays mono).

### DXLoading (soft loader, 0.45.0)

The one loader: DXTable's client/Inertia busy state renders it too, in
place of the table on a FIRST load only (#211). After the table has once
been shown idle (`hasSettled`, which only goes true) a busy table stays
mounted and bvn dims it through `aria-busy` (opacity 0.55, the provider-mode
look); with no rows the loader renders BELOW the kept headers. "No rows"
alone cannot be the test: a filter that matched nothing would unmount the
input being typed in. The dimming fades (`.table.b-table { transition:
opacity 0.2s }` in theme.scss, all modes; none under reduced motion), so a
test reading the dimmed opacity must poll. Pinned by
`DXTable-BusyKeepsRows.test.ts`. Styles are global in theme.scss under
`.dx-loading` with `--dx-loading-*` tokens. Three things that are not
obvious:

- **The `role="status"` box renders at once**, sized by its hidden contents
  (`visibility: hidden` on the children, never `display: none` or a `v-if`),
  and the delay only adds `.dx-loading--shown`. A live region inserted
  together with its text can go unannounced, and the held space stops a
  jump. Even `delay: 0` reveals a task after mount for the same reason.
- **The spin speed is set on `.spinner-border` itself**: Bootstrap declares
  `--bs-spinner-animation-speed` there, so a value on `.dx-loading` is
  overridden. The same specificity beats Bootstrap's reduced-motion
  slowdown, so theme.scss restates it (double) under
  `prefers-reduced-motion`.
- **Light tokens go on `:root, [data-bs-theme="light"]`**, as the chart
  tokens do, or a light section inside a dark page inherits the dark set.

Testing: reduced motion is emulated for real with
`cdp().send('Emulation.setEmulatedMedia', { features: [{ name:
'prefers-reduced-motion', value: 'reduce' }] })` (from `vitest/browser`;
reset in `afterEach`), then computed styles are read. Pinned by
`tests/components/DXLoading.test.ts`.

### DXForm validation errors (#194)

Three owners, nothing else writes their state:

- **`useForm`** owns what the last submit failed with: `submitFailure`
  (`{ message, errors }`, a copy; cleared when a submit starts and on
  success, untouched by edits/`clearError`/`setErrors`) and
  `failedSubmitCount`.
- **`utils/formErrorTargets.ts`** (`resolveErrorTargets`, pure, no Vue) owns
  which field/tab/label an error key belongs to (`errorKeys` patterns, then
  exact key, then longest dot prefix; hidden fields own nothing). DXForm calls
  it with ITS visibility (`visibleTabKeys`, `isFieldVisible`) for the tab
  choice, the auto-scroll and the summary rows, so the three cannot disagree.
  Don't add a second matcher.
- **DXForm** owns the active tab, by key: one writer (`commitTabKey`), one
  decision watcher. A failure is `failedSubmitCount` changing OR the errored
  key set growing (so `setErrors` without a submit still selects its tab); an
  error clearing never moves the tab; errors at mount select theirs.

The summary (`DXFormErrorSummary`) renders at `errorSummary: 'footer'` by
default, directly above the submit button, never inside a tab pane; while it
shows a failure the top `DAlert` (`shouldShowMessage`) does not render.
**Its heading is NOT the server's message when there are field errors**:
Laravel's default 422 message is the first error plus "(and N more
errors)", which repeated the first row, so the heading is `title`
("Couldn't save. Please check:"; `errorSummaryTitle` on DXForm/DXTable).
With no field errors (message-only 422, 500, network) the server's
message is the heading. Owned rows (buttons) come first; unowned rows
(text) follow in a second `<ul>` under a `<p
class="dx-form-error-summary__other-title">` ("Other problems",
`otherTitle`/`errorSummaryOtherTitle`), only when both kinds exist; medium
weight, one step under the semibold heading. `humaniseErrorKey` (unowned
rows, label fallbacks, DXRepeater headers) drops a trailing `id` word
(`supplier_id` → "Supplier") and reads a bare `id` as "ID".
`scrollToError` scrolls the first owned field on the selected tab
(`[data-dx-field-key]`, set on DXField's roots to the data path) into view
after the pane mounts, skipping a target that never renders; no focus. A
field taller than the window scrolls by its input (centred), or by its
first focusable when it has no editable control (a picker button). **A
`field(<key>)` slot gets NO wrapper** (three review rounds broke layout with
one: a block wrapper changed grid/flex items, `display: contents` broke
scrolling): it renders exactly what the consumer wrote and opts in to being
reachable by binding the `targetAttrs` slot prop. Reachability is LOOKED
UP ON USE, never precomputed: a summary click and the auto-scroll each query
the form's root element for the marker at that moment (after the failure's
render has flushed), so a child that marks itself after its own async
state, a marker rendered by the failure itself, a lazy pane opened by the
click and a teleport into the form all count; a teleport out of the form
does not. (A round that had DXFormField report "marked" after each render
went stale four ways, since a child's own re-render never reaches the
parent's `onUpdated`.) Every row owned by a field is a button. A click that
finds no marker within the render frames, or nothing focusable in it,
moves focus to the selected tab's button and scrolls its pane into view,
so focus never drops to the body; auto-scroll skips the target for the next
one.
Both prefer the element for the EXACT error path (`lines.1.price`, a
repeater row) and fall back to the owner after the render frames. A summary
row (or the exposed `focusErrorTarget`) selects the tab and focuses the
field's EDITABLE control first (never its info button), waiting about a
second while no candidate passes `canTakeFocus` (disabled, `aria-disabled`,
inert, disabled fieldset, not focusable; `tabindex="-1"` IS focusable, it
only leaves the Tab order) and re-querying by key while the field's element
is replaced or briefly absent, counting a focus only when
`document.activeElement` is the control. Keys are matched by attribute
VALUE, not a built selector, so quotes/brackets/uuids need no escaping; a
removed tab key gets a fresh pane id when reintroduced (the cache is
pruned), a `when`-hidden one keeps its id. Sub-field labels in the resolver
resolve against the ROW, as DXRepeater does, and a throwing label falls back
to the humanised key. A field's `rowLabel(row, index)` replaces the whole
"<label> (line N)" for a numeric row key nested under its key (not for keys
claimed through `errorKeys`); empty/undefined/throwing keeps the line form.
The summary follows the row that FAILED (`submitFailure.failedRows`, by
row identity, first numeric segment only): `focusKey` is its current
index, or the field's key when it is gone (removed, replaced, or flagged
by `softDeleteKey`), and then `focusErrorTarget` focuses the field's
container (`:scope > fieldset`, else the marker, with a `tabindex="-1"`
removed on blur), never a row's control. `rowLabel` gets the same index
"(line N)" counts. A slot's `update` clears `<key>.` errors only when the
array's rows changed by identity/order (`haveRowsMoved` in DXField), not
per keystroke, and never for a non-array value. A tab index the parent sets while every tab is hidden
is held (`pendingRequestedIndex`) until tabs appear. DXTable's modal
renders the summary in its footer with the inner form on
`error-summary="external"` (NOT `false`, which brings the top alert back for
message-only failures: two alerts), and `useResourceEditor` toasts a
failure (save or delete, any status) only when its session's modal has
closed; while it is open the footer summary is the report (`onError`
receives the `ApiError`, not an errors map).
Bootstrap sets `scroll-behavior: smooth` on `:root`, so a scroll test must
wait for `scrollY` to settle (two equal reads) before reading rects; a scroll
that STARTS late (after a skipped target's frames) needs a fixed wait first,
or two equal reads of 0 pass before it begins. Pinned by
`DXForm-ErrorSummary.test.ts`, `DXForm-ErrorReach.test.ts`,
`DXForm-ErrorTab.test.ts`, `DXForm-TabState.test.ts`,
`DXTable-ValidationSummary.test.ts`, `utils/formErrorTargets.test.ts`.

### DXForm slot `model` and `setField` (#233)

The `model` DXForm hands its slots is a COPY (context + form data, rebuilt
on every change), wrapped in `shallowReadonly`: a top-level write warns in
development and is a no-op (it never reached the form; Omni Tend shipped two
unsaved-field bugs that way). Shallow on purpose: nested arrays/objects are
the form's own and `model.list.push()` has always worked; a deep `readonly`
would turn that into silent loss in production. Slots write other fields
through `setField(key, value)` (`utils/formFieldWrite.ts`: key or dot path,
marks touched, clears the error), defined in DXForm, DXFormField and DXField
from their own `form`, and passed BY NAME through DXTableEditorModal's slot
mapping (a new slot prop there must be added to each mapped slot). It
clears `<key>.` errors when an array's rows differ from the form's CURRENT
ones (or the same array comes back); unlike DXField's `update` it has no
`lastSeenRows` baseline, so mutate-then-pass-a-copy is not detected (docs
say to pass a new array). The `component` escape hatch gets no `setField`:
an undeclared prop would land on the consumer's root as an attribute. Pinned by
`tests/components/DXForm-SlotModel.test.ts`.

**"(line N)" counts the rows on screen (#232).** For a field with
`softDeleteKey`, `visiblePositionOf` in `formErrorTargets.ts` subtracts the
flagged rows above the index (DXRepeater's `isSoftDeleted` test: objects
only), as the repeater's own row `index` counts. A row still present is
counted among the LIVE rows; a row that is gone keeps the line it failed
on, counted among `FailedRow.siblings` (a shallow copy of the array's rows
that `useForm` takes when the submit fails, one list shared per array), so
removing a row above afterwards does not renumber it. `rowLabel(row,
index)` gets that same on-screen position, not the array index; the focus
key keeps the array index (it is a data path).

### defineForm's unknown-option check (#239)

`defineForm(fields: TFields & KnownFieldKeysOnlyIn<TFields>)`: a key
`FormFieldDefinition` does not declare is typed `UnknownFieldOption<"key">`,
so a misspelt option (`attrs` for `inputProps`) errors at that key, on
repeater sub-fields at any depth. Three things that are not obvious:

- **Tuples only.** A list written inline infers as a tuple under the `const`
  type parameter and is checked; a list of unknown length (`number extends
  TFields["length"]`: `FormFieldDefinition[]`, an app's `AppField[]` with
  keys of its own) and a field with a string index signature pass through.
  Checking those broke valid consumer code in review.
- **`UnknownFieldOption` must stay an object type.** `never` or a string
  literal collapses the whole field to `never` when the misspelt option's
  value is itself a literal (`as const`), and the error lands on every key.
- **A generic helper cannot forward its list** (the check is deferred for a
  type parameter): it casts to `readonly FormFieldDefinition[]` and declares
  its return type with the exported `InferFormData`.

Pinned by `tests/types/DefineFormUnknownKeys.fixture.ts`. Inference is
untouched: a literal default is still inferred as its literal type (#284).

### defineForm data types (#284)

`InferFormData` maps each field through `FieldDataType` (defineForm.ts): a
single-literal default widens to its primitive, a readonly tuple (only inline
`const` inference makes one) to an array of widened elements, no default
falls back to `TypeDefault` (the type-level twin of `defaultValueForType`:
change them together), `null` adds `| null`. A UNION is never widened and a
mutable array, or a readonly one of unknown length, is kept: those were
written with `as`. A repeater with a `fields` tuple takes its rows from
`fields` even when `default` seeds rows; an `any` default stays `any`; the
default is read through `"default" extends keyof`, so a declared optional
`default?:` is seen (and handled as a union with `undefined`, below).
`WidenLiteral` widens only a
concrete literal: `IsLiteralKey` (a literal is a REQUIRED key of
`Record<T, 1>`, a wide primitive or template pattern an index signature)
after a `keyof` comparison that keeps branded primitives. An enum member
is a literal, so it widens. `""` on a kind whose `TypeDefault` is `any`
(select's "nothing chosen") stays `any`. Inside an inline tuple
(`WidenConst`) only primitives and nested inline arrays are worked out; an
OBJECT element is `any`. Do not bring back deep widening of objects: an
inline object cannot be told from a declared one, and three review rounds
of heuristics (all-readonly, mixed-readonly, union guards) each lost a
declared type. `IsUnion` must stay `true extends …` (overlapping unions
make the raw test `boolean`). A union with `undefined` (`default:
props.row?.name`) becomes `Exclude<…, undefined> | TypeDefault`. `FieldDataType` and `TypeDefaultOf` distribute over unions (a
field union, a `type` union; the whole `FieldType` comes out `any`).
Top-level inline object defaults are left alone (an asserted interface
cannot be told from an inline literal). Pinned by
`tests/types/DefineFormDataTypes.fixture.ts` (red against the old
inference).

### DXCurrencyInput decimals (#220)

BFormInput is driven CONTROLLED (#273): `model-value` plus an
`update:model-value` listener (which does nothing), so Vue's useModel keeps
no copy inside it and the input shows only `displayValue`, which only this
component writes. `handleInput` judges every input (more places than
`decimals`, trailing zeros not counted, an exponent applied to the digits):
a refused one has the last accepted text written back into the element and
nothing is emitted. Remove that listener and 20 of the currency tests fail:
uncontrolled, bvn's own copy of the typed text was re-rendered over the
restore (why #220 first had to undo through bvn's `formatter` with a
per-event verdict). NOT a plain `<input>`: BFormInput registers its id with
the surrounding BFormGroup, which is where the label's `for` and the group's
state come from, and bvn does not export the key to do that ourselves.
A consumer `formatter` runs in `handleInput` (input events only; output a
number input cannot hold is ignored); bvn gets INERT `formatter`
(`keepAsTyped`), `lazy-formatter` and `debounce` bound after the attrs,
because a value merely left out is filled from a BApp `defaults` entry
(bvn's useDefaults checks only for `undefined`). Minor units come from the
typed DIGITS (`parseDecimalText` + `toMinorUnits`), never float
multiplication; places are counted by position arithmetic, never a string
the size of the exponent (`1e-999999999` threw). A result past what a
number holds is refused ("Use a smaller amount."); `1e400` itself is
unparseable to Chrome (badInput), so it takes the transient path.
Nothing is emitted for a refusal, so the shown text ALWAYS equals the
model: no invalid state, no custom validity. (The first design held refused
text in an invalid state; DXTable's modal Save, a reset to the same value and
a hidden tab all tripped on it. Don't bring it back.)

The message is a polite live region and the input group's LAST CHILD (one
root; a fragment root made it a separate flex/grid item in the consumer's
layout). It mounts at the first refusal and then STAYS (empty, no height),
with `has-validation` on the group, laid out as a GRID (`auto
minmax(calc(5.5rem - var(--bs-border-width)), 1fr)` + `grid-auto-columns:
auto`, message `1 / span 16`), not flex-wrap (which dropped a long affix
onto its own line). It is NOT cleared on blur: a row removed between
mousedown and mouseup lost the click on the button below. It clears on the
next accepted input, the next focus and an outside model change; a
repeated refusal toggles a trailing NBSP so it is re-announced; a
generation token drops a stale queued fill. A never-refused field renders
its old markup (the affix snapshot holds).

The model watcher resyncs on any change that is not the echo of the
field's own last emit, and on a `decimals`/`minorUnits` change, even while
focused (#69 still holds: the user's "5.5" is not reformatted mid-edit);
`lastAcceptedText` is the restore target. `""` with `validity.badInput` (a
lone `-`, `1.5e`) is transient: nothing emitted, restored on blur; `""`
without it is a genuine clear. Attrs are filtered in the render
(`attrsForInput($attrs)`; camelCase `ariaDescribedby` merged); `input` is a
declared emit re-emitted for accepted input only. Pinned by
`DXCurrencyInput-Decimals.test.ts` and `DXCurrencyInput-OneOwner.test.ts`.

DAutocomplete moves `aria-label`/`-labelledby`/`-describedby` onto its
input by DOM writes (`role="combobox"` lookup, a MutationObserver for
re-renders), because BAutocomplete leaves them on its root (#247); keep
them out of the attrs passed to bvn. Known limit: they are written on
mount, so server-rendered HTML has none until the client hydrates. The
filter runs in the template (`attrsForBvn($attrs)`), never a computed: a
computed over `Object.entries(attrs)` tracks nothing while attrs are
empty.

### Field affixes: `append` / `prepend` (0.49.0)

Unit text in an input-group cell beside the input, resolved in DXField
(`MaybeFn`, through `resolveText`, so a throwing function shows no cell).
**A field without an affix must keep its bare markup**: every consumer's
layout depends on it, so the affix is a separate template branch
(`hasTextAffixes` in DXField, `hasAffixes` in DXNumericField) placed BEFORE
the untouched bare branch, never a wrapper around every input.
`tests/components/DXField-AffixMarkupUnchanged.test.ts` snapshots the
no-affix markup of every affected type, recorded on 0.48.2 before the
feature; if it goes red, the change regressed other consumers: do not update
the snapshot to make it pass. The group itself is the internal
`DXFieldAffixGroup` (cells with ids for the input's `aria-describedby`;
`plaintext` renders one line of text, "120 minutes", not a group around a
borderless input). Currency forwards `append` to DXCurrencyInput (before
`v-bind="inputProps"`, so `inputProps.append` still wins) and ignores
`prepend`; a percentage's `append` replaces its "%". **Plaintext
number, percentage and currency are text too, affix or not (#260)**: a
plaintext number or percentage takes DXNumericField's affix branch ("%" is
a percentage's trailing unit) with `dx-tabular`, and DXCurrencyInput's
`plaintext` PROP renders DXFieldAffixGroup's text ("£12.50", plus `append`)
with `dx-tabular`, bypassing the input machinery (no input, listeners or
live region). DXFieldAffixGroup's text is the ONE plaintext rendering
for a value with a unit: don't add another. `utils/affixText.ts` holds
the shared rules, used by both: `attrsForPlaintext` (an ALLOW rule: a few
global attributes, `data-*`, and all ARIA except a documented control-state
set, camelCase ARIA written kebab-case; `role` and `tabindex` dropped, so
the text is never a focusable widget), `numberInputText` (show only what
`<input type="number">` would: "abc"/NaN/" 5 "/"1e309" show empty), and the
joining. A prepend is SPACED by default ("approx. 5", "No. 42", "Tel:
0123", "CHF 12.50", "Temp ° 5", the 0.49.0 behaviour); it joins only when
the TRIMMED prepend is one token ending in `\p{S}` or `#`/`@` ("£120",
"#12", "@ada"). The minus
moves first ("-£5") only for a caller-declared numeric value after a
currency sign (`\p{Sc}`), never sniffed from text. An append starting
with "%" joins, any other is spaced. `inputProps: { plaintext: true }`
renders text on number/percentage too (`showsText`), as it does on
currency. DXForm's `focusErrorTarget` sends a field DXField marks
`data-dx-static-value` (its OWN plaintext numeric/affix text, never a
`value` slot) that holds nothing focusable outside its legend straight to
its fieldset (`focusFieldContainer`) instead of the ~1s wait for a control
(`isStaticValueField`); a slot showing the same class keeps the wait, since
its control may mount later. Plaintext text-family and date fields
still render a plaintext `<input>`. With no input registered, BFormGroup
renders the label as the fieldset's `<legend>` (`col-form-label pt-0`);
in a VERTICAL group theme.scss gives that legend a label's spacing
(`.b-form-group > legend.col-form-label.pt-0`: no bottom padding, the
form-label margin), which every legend row needed (it sat 3px low); a
horizontal legend is inside `.row` and keeps the padding. An empty value
keeps a line via `.dx-field-affix-plaintext:empty::before` (a zero-width
space). The snapshot entries "number, plaintext", "percentage, plaintext"
and "currency, plaintext" were re-recorded for #260; every other entry is
still the 0.48.2 markup. Pinned by `DXField-PlaintextNumeric.test.ts`.

### DXBasicForm

**Purpose**: Render forms from field definitions with validation

**Props:**
```typescript
interface FieldDefinition {
  key: string;
  label?: string;
  type: 'text' | 'email' | 'password' | 'textarea' | 'select' | 'checkbox' | 'date' | 'tel' | 'number';
  placeholder?: string;
  required?: boolean;
  options?: Array<{ value: string; text: string }>;  // For select fields
}

interface Props {
  fields: FieldDefinition[];
  form: ReturnType<typeof useForm>;
  submitText?: string;
}
```

**Usage Example:**
```vue
<template>
  <DXBasicForm
    :fields="fields"
    :form="form"
    submit-text="Create Customer"
    @submit="handleSubmit"
  />
</template>

<script setup lang="ts">
import { useForm, DXBasicForm } from '@omnitend/dashboard-for-laravel';

const form = useForm({
  name: '',
  email: '',
  country: 'UK',
});

const fields = [
  {
    key: 'name',
    label: 'Name',
    type: 'text',
    required: true,
    placeholder: 'Enter name',
  },
  {
    key: 'email',
    label: 'Email',
    type: 'email',
    required: true,
  },
  {
    key: 'country',
    label: 'Country',
    type: 'select',
    required: true,
    options: [
      { value: 'UK', text: 'United Kingdom' },
      { value: 'US', text: 'United States' },
    ],
  },
];

const handleSubmit = async () => {
  await form.post('/api/customers');
};
</script>
```

### DTable

**Purpose**: Wrapper around Bootstrap Vue Next table with type safety

**Features:**
- Custom cell rendering via slots
- Row click events
- Responsive
- Hover effects

**Usage Example:**
```vue
<template>
  <DTable
    :items="customers"
    :fields="fields"
    hover
    responsive
    class="clickable-rows"
    @row-clicked="handleRowClick"
  >
    <template #cell(business_name)="{ item }">
      <div class="fw-semibold">{{ item.business_name }}</div>
      <small class="text-muted">{{ item.contact_name }}</small>
    </template>
  </DTable>
</template>
```

### DXTable internal structure (façade)

`DXTable.vue` was a ~2600-line god-component (table + CRUD + modal + request
client). It is now a **thin façade** (~1740 lines: props/emits, mode detection,
the single table render, and wiring) composing four internal pieces — none of
which are exported; they exist only to keep `DXTable` factored (#123, #129):

- **`DXTableShell.vue`** — the card/plain chrome wrapper.
- **one `<DTable>` render** driven by a `tableModeBindings` computed — the
  filter row, headers, dotted-cell rendering and slot forwarding live **once**
  for all three data modes (provider / client-side / inertia), not copied per
  mode. `activePagination` + `handleActivePageChange` likewise drive one footer.
- **`DXTablePagination.vue`** — the pager + per-page selector + info line (one
  footer for all modes). Since v0.32.0 the pager is a **custom windowed pager**
  (#155, custard-style: «Previous / 1 2 … window … 44 45 / Next», client-computed
  from current/last page), NOT bvn `BPagination` — it renders `DButton`s and owns
  its `.dx-pager :deep(.btn)` styles (a `:deep()` in DXTable would not cross the
  boundary — see the BVN-styling note above). `DPagination`/`BPagination` stays
  exported but is no longer used by the table.
- **`useResourceEditor.ts`** (composable) — the create/edit/delete concern:
  modal state, form seeding + visibility rules, the `showUrl` fetch, submission,
  toasts. Pure logic; it never touches the table's data/sort/filter/page state.
- **`DXTableEditorModal.vue`** — the edit modal: `DModal` + `DXForm` + the
  `edit-value`/`edit-span`/`edit-password-actions`/`tab-*` slot mapping. DXTable forwards the consumer's
  edit slots to it generically; **these reach `DXForm` across two component
  hops**, so any change there must be DOM-verified (the bindings must survive
  both hops — guarded in `tests/components/DXTable-EditTabs.test.ts`, which
  goes red when the forward is neutered).

The three seams between the editor and the table: `editFields` presence →
`rowsAreInteractive`; `handleRowClick` → `editor.openEdit` (the row→modal
bridge, still emits `rowClicked` regardless); a `refresh()` callback the editor
calls after a successful op. Plan: `plans/2026-07-18-dxtable-decomposition.md`.

**Backend-convention adaptation goes through the `api-adapter` prop** (0.33.1)
— `request(params)` returns the wire params, `response(body, { params })`
returns the dfl `{data, pagination?, filterValues?}` shape. This is the
sanctioned seam for consumers whose backend speaks a different convention
(spatie params, foreign envelopes). It exists because #132's axios→fetch swap
silently bypassed consumer **axios-interceptor bridges** even though the
provider params never changed — a transport swap is a breaking change for
interceptor-dependent consumers. When changing how DXTable *sends* requests,
check that the adapter seam still covers what interceptors used to. A
bare-array response renders rows with no pager (never a silently empty table);
plan: `plans/2026-07-20-dxtable-033-provider-contract-regression.md`.

**Edit modal footer (#244):** DXTableEditorModal's buttons stack below a
FOOTER width of 432px (27rem; `EDIT_FOOTER_STACK_BELOW_PX`, between a 430px
phone's full-screen footer, 398px, and a 500px md modal's, 466px). ONE
owner: `useContainerWidth` on `.dx-edit-footer-container` (stacked until
measured, 24px band) sets `.dx-edit-footer--stacked` AND the DOM order
(stacked: commit, Cancel, Delete; wide: Delete, Cancel, commit), so Tab
order matches the screen. Not a `@container` query: CSS cannot change DOM
order, and two owners could disagree. The width is the DESIRED layout;
the applied one (class and order together) follows it at once EXCEPT
while focus is inside the footer, where it is held until focus leaves
(`focusout`, checked a task later so a window blur keeps it held) or the
modal closes/reopens. Reason: a reorder moves the focused button, which
blurs it, and restoring focus afterwards fails in a real modal because
bvn's focus-trap sees the moved node as removed and focuses `.modal`
after Vue's patch (rounds 2-3 restored focus and passed only because the
tests stubbed Transition, so `shown` never fired and the trap was off;
every footer test now uses real transitions and proves the trap first).
Styles global (BModal teleports). BModal keeps the footer mounted while closed, which is why
`useContainerWidth` treats an entry whose content AND border boxes are 0 by
0 (not rendered) as UNMEASURED:
it publishes nothing and the next real width is judged without the
hysteresis band, or a band-width footer was wide on the first open and
stacked on the next (DXForm `auto` and DXStackingTable had the same latch
through a hidden pane). Pinned by `DXTableEditorModal-Footer.test.ts`
(real Tab presses, per-frame no-flash checks on the first and second open
including a band width, the held layout both ways) and
`container-width-hidden.test.ts`.

## Composables

### useForm

**Purpose**: Type-safe form handling with validation and submission

**Features:**
- Form state management (data, errors, processing)
- HTTP methods (post, put, patch, delete)
- Validation error handling
- Success/error callbacks
- Reset and clear errors methods

**API:**
```typescript
const form = useForm({
  name: '',
  email: '',
});

// Submit methods
await form.post('/api/users', options);
await form.put('/api/users/1', options);
await form.patch('/api/users/1', options);
await form.delete('/api/users/1', options);

// Form state
form.processing;          // boolean - is form submitting?
form.errors;              // ValidationErrors object
form.hasErrors;           // computed boolean
form.recentlySuccessful;  // boolean - was last submit successful? (clears after 1.5s)
form.wasSuccessful;       // boolean - latest submit succeeded (until the next submit; DXForm's saved state)

// Form methods
form.reset();             // Reset to initial values
form.clearErrors();       // Clear all errors
form.clearError('email'); // Clear specific field error

// Options for submit methods
interface FormSubmitOptions {
  onSuccess?: (data: any) => void;
  onError?: (errors: ValidationErrors) => void;
}
```

## Styling Guidelines

### Type scale (base 16px, three-tier, since v0.39.0)

`$font-size-base` is **`1rem` (16px)** — the default tier for body text, table
cells, form controls and buttons. Two smaller tiers fall out of Bootstrap
defaults: **14px small** (`.small` / `<small>`, Bootstrap's `.875em`) for
sub-lines, hints and muted meta; **12px extra-small** (`.75em`) for badges and
fine print. Badges self-land at 12px. It was 14px until 0.39.0, which read
miniaturised against rem-fixed chrome; 16px matches legacy omnitend. `--dx-input-height`
is ~38px at this base. When judging an optical spacing tweak (a check-box margin,
a caret offset), prefer an **em** value (scales with the tier) and judge it
against a rendered screenshot at 16px, not the maths — glyphs seat
differently in the line box per typeface. The dense **sidebar** metrics (#95, `0.875rem` headers) are
rem-pinned and intentionally stay 14px regardless of the base.

**Headings are small and weight 500** (legacy omnitend's weight): h1 1.25rem,
h2 1.15rem, h3/h4 1.05rem, h5/h6 1rem (so neither outranks h4). h1 sits at
Bootstrap's RFS threshold, so nothing rescales on narrow screens. Explicit
weight utilities still win: DXDashboardNavbar's page title is an `h4
fw-semibold` (Poppins 600, which is why that face is bundled). **Table text**:
body cells `$table-color: var(--bs-body-color)` (#212529, not Bootstrap's
pure-black emphasis colour), headers `$table-th-font-weight: 500` (was the
browser's bold) in `--dx-table-header-color`. Pinned by
`tests/components/typography.test.ts`.

### Typefaces (bundled, since the fruity-palette pass)

- **Three families**: Maven Pro (body), Poppins (display) and the IBM Plex
  Sans DIGITS for tabular figures (below).
- **Body: Maven Pro** (`$font-family-sans-serif`). **Display: Poppins**, a
  theme token `$dx-font-family-display` → `--dx-font-family-display`, applied
  by the theme to **h1–h4 / `.h1`–`.h4` only** (via `$headings-font-family`;
  h5/h6 are reset to the body face). Consumers use the token for product names;
  dfl applies it to nothing else. Never call it "display name": that phrase is
  a product field downstream.
- **Both are bundled** as woff2 with `@font-face` + `font-display: swap`
  (`$dx-bundled-fonts` in theme.scss): Maven Pro 400/500/600/700, Poppins
  500/600. Sources and their SIL OFL 1.1 licences live in
  `resources/fonts/<family>/` (`OFL.txt` beside the files; the package ships
  `resources`). A weight that is not in the list gets synthesised, so add a
  face rather than relying on it.
- **Extraction**: Vite inlines every CSS-referenced woff2 in lib mode, so
  `scripts/extract-icon-font.mjs` writes EVERY inlined woff2 out to
  `dist/assets/<source-name>-<hash>.woff2`, naming each by matching its bytes to
  `resources/fonts/**` or the bootstrap-icons font. Same reason and mechanism
  as the icon font (#77).
- **Poppins is subset to Latin** (about 12 KB a face, from 50 KB with
  Devanagari) by `scripts/subset-poppins.py build <Poppins-Medium.ttf>
  <Poppins-SemiBold.ttf>`, from the upstream TTFs. The kept ranges are literals
  in the script: Basic Latin, Latin-1, Latin Extended-A and Additional, General
  Punctuation, currency, letterlike and maths symbols. Poppins has no arrows or
  check marks, so a UI arrow in a heading falls back to the next font. All
  layout features and every name record (the OFL licence, IDs 0/13/14) are
  kept. Poppins has no kerning to keep: its GPOS only positions Devanagari
  marks. Subsetting is allowed because Poppins' OFL has no Reserved Font Name.
  `scripts/subset-poppins.py check <files>` asserts the glyphs English/UK
  headings and product names need (A–Z, a–z, 0–9, £ € & quotes, dashes,
  ellipsis, bullets, é è à ç ñ ö ü ä), that Devanagari is gone and that the
  licence records survive; `build` runs it on its output. woff2 output needs
  the Python `brotli` module.
- **Never subset or modify the Maven Pro files.** They are the upstream woff2s,
  byte-identical, because Maven Pro's OFL has a Reserved Font Name: a modified
  copy could not keep the name.
- **Figures: IBM Plex Sans digits as `"DX Figures"`** (#215,
  `$dx-figures-fonts` in theme.scss, separate from `$dx-bundled-fonts`):
  400/500/600/700, `unicode-range: U+0030-0039`, `size-adjust: 94.8%`. Chosen
  side by side against other candidates: Maven Pro has no `tnum`, Plex
  Sans's default figures are tabular. Digits only, so `£ , .` and letters
  fall through to the next family; 94.8% because Plex's '0' is 0.710em tall
  against Maven Pro's 0.673em (with it, decimal points align to <0.02px; no
  `ascent-override` needed). The token `$dx-font-family-figures` (!default)
  → `--dx-font-family-figures` holds ONLY the figures face (`"DX Figures"`);
  each rule appends the fallback itself, `var(--bs-body-font-family)`, or
  `var(--dx-font-family-display)` in and on h1–h4 (`:where(h1…h4, .h1….h4)
  .dx-tabular` and `.dx-tabular` on one; without it heading letters turned
  into Maven Pro), or `var(--bs-font-monospace)` in and on code/kbd/samp/pre. That is why the token
  is not "DX Figures, <body stack>": one token then serves both contexts and
  a swap (Inter, Plex Mono) reaches headings too. `initial` is the opt-out:
  the `var()` goes invalid, so the element inherits its parent's family.
  Limit: CSS cannot say "the inherited face" inside a font list, so in
  other display-face text (the light sidebar) the fallback is the body face.
- **Never subset or re-encode the Plex files either**: "Plex" is a Reserved
  Font Name. They are IBM's own Latin1 split woff2s from the npm package
  `@ibm/plex-sans` 1.1.0 (`fonts/split/woff2/`), version and sha256 in
  `resources/fonts/ibm-plex-sans/SOURCE.txt`, licence as `OFL.txt` (the
  package's `LICENSE.txt`, unmodified). Get new ones with `npm pack`, NOT
  `npm install` (the package has a `postinstall` telemetry script).
  `theme-fonts.test.ts` hashes both the source copies and the shipped
  `dist/assets` files against the recorded sha256 (crypto.subtle). About
  21–22 KB a weight (84 KB for the four), each fetched only where a tabular
  digit of its weight renders.
- **Test the faces LOAD, not the names**: `tests/bundle/theme-fonts.test.ts`
  renders text in each face and asserts the `document.fonts` entry reached
  `status === "loaded"`. A `font-family` check passes with the font missing
  (it did for Poppins, which the theme named but never shipped), and a face that no rendered text uses
  stays `unloaded`, which the test also catches.

### Layout tokens: dashboard gutter and form label column

- **One dashboard gutter, 20px; 16px below `sm`** (`$dashboard-gutter-x` /
  `$dashboard-gutter-x-phone` → `--dx-dashboard-gutter-x` on `:root`, the
  phone value matching the full-screen modal's 1rem padding).
  theme.scss applies it as the horizontal padding of the `.container-fluid` directly inside
  `.dashboard-navbar` AND inside `.dashboard-main` (which keeps only `py-4`), so
  the navbar's first item starts exactly where page content starts. In
  DXDashboard's centred branch the `DRow`'s negative margins and the `DCol`'s
  padding cancel, so the content edge is the gutter there too. Don't put
  horizontal padding back on `<main>` or the navbar's container; pinned by
  `tests/components/DXDashboard.gutter.test.ts` (rendered rects, both sidebar
  states, both content branches, the wrapped navbar below `md`).
- **One top band**: `--dx-dashboard-header-bg` paints the navbar AND the
  light sidebar's brand row (the latter reads it at the element, via
  `var(--dx-sidebar-header-bg, var(--dx-dashboard-header-bg))`, so an override
  anywhere above reaches both); `--dx-dashboard-header-border-width` is the
  line under it, `0px` by default (a unit, because it is subtracted in the
  content-budget calc) and 1px under `.dashboard-layout--sidebar-dark`, where
  the brand row stays navy (`--dx-sidebar-header-bg: transparent`). The
  navbar has no `border-bottom` utility class any more.
- **One header height** (`--dx-dashboard-header-height`, 64px): the sidebar
  header's `height`, the navbar's `min-height` and its bar's floor, and the
  navbar content budget all derive from it, so the two bottom edges meet. Never
  size either element on its own (greendragon's stepped corner came from
  exactly that). Pinned by `tests/components/DXDashboard.header.test.ts`,
  which also pins the one-row phone navbar (search `flex: 1 1 0`, 9rem floor,
  `kbd` hidden by the `dx-navbar-search` container query below 16rem).
- **Sticky inside the page (#227)**: `.dashboard-content` is `overflow-x:
  clip; min-width: 0` (after a `hidden` fallback for Safari < 16), never
  `hidden` alone (that makes it the page's scroll container, so nothing
  inside sticks; `min-width: 0` stops a wide child widening the document).
  The NAVBAR SCROLLS AWAY on purpose (`position: relative`, decided
  2026-12-02: sticky took a third of a small landscape phone when the
  actions wrap). A sticky navbar would also need a page offset token,
  `scroll-padding-top` on `html` for scroll-to-error/anchors, and a z-index
  above `.sticky-top`: see the closed review rounds on #270. Pinned by
  `tests/components/DXDashboard.sticky.test.ts`.
- **Default horizontal label column is 45%** (`$dx-form-label-width` →
  `--dx-form-label-width`). With no `labelCols` from the form or field,
  DXField passes BFormGroup `labelColsSm: true` (a `col-sm`, so it stacks below
  `sm`) plus the class `dx-field-label-col--default-width`, which theme.scss
  sizes from `sm` up; the input is a plain `.col`. Any explicit `labelCols`
  skips the modifier and uses the 12-column grid as before. Because the default
  stacks below the `sm` VIEWPORT, a layout test of horizontal rows must set a
  wide `page.viewport` (the runner's default window is 414px). Pinned by
  `tests/components/DXForm-LabelWidth.test.ts`.
- **Horizontal label centring**: the label column carries a top padding equal
  to a text input's, so its first line centres on a 1-line input; checkboxes,
  radios and switches get the same top margin (`.dx-form--horizontal
  .form-check`). Switch-list rows instead centre the whole `.row`
  (`.dx-switch-list-row .row` in theme.scss) so a trailing notes input lines
  up too. A utility class on a `DFormGroup` lands on bvn's WRAPPER div, not
  the inner `.row`, so it cannot change the row's alignment. Consumer markup
  in a `value(key)` slot must follow the same rule (a bare native checkbox
  sits 11px high; a `mt-2` wrapper pushes a control 8px low). **Display-only
  content needs nothing (0.42.1)**: a row whose content column holds no form
  control (`$dx-display-only-row` in theme.scss: no `input` other than
  hidden, `select`, `textarea`, `button`, `.btn`, `.form-control`,
  `.form-select`, `.form-check`, `.input-group`, `[contenteditable]`) is
  `align-items: baseline`, so the value's FIRST line of text, whatever its
  shape (text, link, flex row, stack), sits on the label's. Two helpers make
  shapes offer that text as their baseline: a table's first-row cells are
  `vertical-align: baseline` (with every cell `middle`, CSS takes the row's
  baseline from the cell's bottom edge, ~6px low), and a `.badge` is
  `vertical-align: top` plus half the spare line height (its own baseline is
  its smaller text's, ~2px off). Limits: a control anywhere in the column
  keeps the whole row top-aligned (display text above a button sits high,
  as it always did); content with no text (an image, an icon) puts its
  bottom edge on the label baseline; it needs `:has()` (no fallback beyond
  the old top alignment). Rows holding controls were left on the top
  alignment on purpose: checkboxes, switches and file inputs expose
  synthesized or box-edge baselines. `.dx-form-plaintext` (which carries
  `.col-form-label`'s padding and line-height, and centres a badge the same
  way) still works and is now redundant inside a horizontal form; DXField
  still wraps a `plaintext` field's `value` slot in it. The name reuses
  `plaintext` in its existing meaning (the field option, Bootstrap's
  `.form-control-plaintext`): a value shown without an input box. Pinned by
  `tests/components/DXForm-LabelCentring.test.ts`.

### Semantic colour system (soft-first, since v0.27.0)

The library uses a **soft-first** semantic colour system built on the Omni Tend
brand. Respect it when adding or styling components — don't reach for a loud
solid fill by reflex.

- **Emphasis comes from weight and place, not loudness.** Only **`primary`** is a
  bold SOLID button (the brand navy `#151e2d` fill + light text) — one loud action
  per screen. Every other variant, **including `danger`**, is **soft** (light
  same-hue tint + dark same-hue label); a soft `.btn-danger`/"Delete" is a light
  magenta (`#f9dff2`/`#61124c`). Tertiary actions use a `link` variant restyled
  as a **ghost** (body colour, no underline).
- **The status hues are the "fruity" palette** (2026-10): solids lime `#7bf25a`,
  magenta `#e46ab9`, butter `#efd574`, sky `#7fd7fd`; emphasis (= the base
  `$success/$danger/$warning/$info`) `#236b12`, `#a3247f`, `#8a6d00`,
  `#31586d`. Every label is a dark same-hue ink, never white.
- **`pending` is a seventh variant** (waiting; the next move is not yours):
  solid `#b9a3f0`/`#2a1260` (7.06:1), soft `#e3d3fb`/`#3b1a80` (9.10:1),
  emphasis `#6a43c4` (6.54:1 on white), a violet from chart slot 5 kept clear
  of info's slate blue. It is in `$dx-variants` AND in a pre-import
  `$theme-colors`, so Bootstrap generates `.btn-pending`, `.text-bg-pending`,
  `.alert-pending`, `.list-group-item-pending`, `.link-pending` etc. The subtle
  maps (`$theme-colors-text/-bg-subtle/-border-subtle`, their `-dark` forms,
  and `$utilities-text-emphasis-colors`/`-bg-subtle`/`-border-subtle`) list
  the stock colours BY NAME and only exist after Bootstrap's variables load,
  so theme.scss imports `functions`/`variables`/`variables-dark`/`maps`
  first, merges `pending` in, then imports the whole of Bootstrap (all
  `!default`, so the second read keeps the merged maps and emits nothing
  twice). A new variant needs the same three places. TS: `types/index.ts`
  augments bvn's `BaseColorVariant`, which flows to `ColorVariant`,
  `ButtonVariant` (incl. `outline-pending`) and the subtle/emphasis unions.
  `useToast`'s themed set includes it. Pinned by `pending-variant.test.ts`.
- **Links are the brand navy `#151e2d` and stay underlined** (Bootstrap's
  default `$link-decoration`; only the ghost `.btn-link` drops it). The
  underline is what marks a navy link, so don't remove it.
- **Form errors are crimson `#c8102e`** (`$dx-form-error`, wired into
  `$form-invalid-*` / `$form-feedback-*-invalid-*` before the import), NOT the
  danger magenta, which stays on badges and buttons. That includes the
  invalid FOCUS RING: Bootstrap's `$form-validation-states` builds it from
  `--bs-danger-rgb`, so theme.scss overrides the map's invalid
  `focus-box-shadow` after the variables import. The plain focus ring is
  `rgba($primary, 0.1)` 3px, shared by selects. `.invalid-tooltip` is crimson
  too, via `tooltip-bg-color` in the same merge (a solid Sass colour, because
  `--bs-form-invalid-color` is pink in dark mode). Pinned by
  `focus-rings.test.ts` and `soft-badges.test.ts`.
- **Bootstrap's subtle family is derived from the soft tints** (set before the
  import): `$X-bg-subtle` and the `$table-variants` rows = soft-bg mixed with
  white to **70% white** (`dx-subtle-bg()`; legacy omnitend's rows measure
  about that, danger `#fdf6fb`, warning `#fbf3d8`; 50% read too strong),
  `$X-border-subtle` = soft-bg 10% darker, `$X-text-emphasis` = soft-text.
  Sass emits the mix with fractional channels (`rgb(237, 253.5, 229.5)`), so
  tests compare parsed channels, not strings. The `*-dark` subtle variables are
  still Bootstrap's own derivation.
- **Alerts take the SUBTLE tint, not the soft one**: `.alert-*` = the 70% mix
  background, the `border-subtle` shade as a visible border, soft-text. A soft
  warning alert was the full butter-yellow solid. Badges, soft buttons and
  toasts (their own 50% mix via `--bs-toast-bg`) keep their tints; pinned by
  `soft-badges.test.ts`.
- **Switches** default to the filled-box style (`DXSwitch` / `DXField
  type:'switch'`): the whole box is green when on (the success soft green) / light
  magenta when off (a tint of the danger solid; the bare `.form-switch` thumb is
  the danger emphasis `#a3247f`, `$dx-switch-thumb-off`), with a neutral grey
  pill; `on-variant="neutral"` for mixed cases (#158, v0.31.0).
- **Locked-on switches (#245)**: `.form-switch
  .form-check-input:checked:disabled` is opacity 1; locked shows only as
  the muted label (Bootstrap's `.form-check-label` dimming, plus
  `.dx-switch-list-row--locked`, set by DXField's `isSwitchListRowMuted`,
  for a switch-list row's label column; NOT `:has(:disabled)`, which also
  matched a disabled control in the consumer's slot). Muted means DISABLED
  only (field or option): readonly/plaintext lists lock the switch but keep
  labels at full contrast, since half opacity fails AA on a display page. Test OPACITY:
  computed `background-color` ignores it, so a colour-only check passes
  with the bug present. Pinned by `switch-locked-on.test.ts`.
- **Card caps (#241)**: `$card-cap-bg` is `var(--dx-card-cap-bg)`:
  `#f6f8fd` on `:root, [data-bs-theme="light"]`, Bootstrap's
  `rgba(var(--bs-body-color-rgb), .03)` on `[data-bs-theme="dark"]`.
  Pinned by `card-cap-colour-mode.test.ts`.
- **Status colours are soft** — badges and toasts use the soft tint; alerts
  the paler subtle step of it.
- **Large FILLS use the vivid `solid-bg`, not the emphasis shade** (#154):
  `.progress-bar.bg-success` is the switch-ON lime `#7bf25a`, not the deep
  green emphasis. Emphasis shades stay for outlines/links/text.
- **DXTable header titles are muted grey** by default (#157), token
  `--dx-table-header-color`. Sidebar nav has natural-case group headers since
  #95 (0.875rem headers, 0.3rem link padding), with a **1rem** gap between
  groups (#176) — #95's 0.25rem left a group label closer to the previous
  group's last item than to its own, so the eye attached it to the wrong group.
  Pinned by `tests/components/DXDashboardSidebar.spacing.test.ts`, which
  measures rendered rects rather than class names.
- **Disabled buttons are neutral grey, whatever the variant** (Bootstrap's is
  opacity only, so a disabled warning/success still looked live): fill
  `#e9ecef`, label `#6c757d` (3.95:1; disabled controls are WCAG-exempt),
  opacity 1; outline = no fill + `#ced4da` border; link = grey text. Tokens
  `--dx-btn-disabled-bg/-color/-outline-border`, applied through Bootstrap's
  `--bs-btn-disabled-*` in a `.btn:is(:disabled, .disabled), fieldset:disabled
  .btn` rule that outranks the per-variant classes. No `cursor`: Bootstrap's
  `pointer-events: none` on disabled buttons means it would never show.
  Form-control disabled styling is Bootstrap's (already neutral). **Two
  exceptions keep their OWN variant's colours** (navy primary
  `#151e2d`/`#e9f0f8` by default) at opacity 1, through one rule after the
  neutral one: a **busy** button (DButton `loading`, `aria-busy="true"`),
  disabled only against a double press, and **DXSaveButton's saved state**
  (`.dx-save-button--saved`), a confirmation. Neither is an unavailable
  action, so the colour never changes through a save, only the label and the
  disabled state (product decision 2026-10-04; #182 first shipped saved as
  the success soft green, and 0.42.0 still greyed busy buttons, which made
  every save blink navy → grey → navy). Pinned by `disabled-buttons.test.ts`.
- **`success`/green means a positive _outcome_, not "save".** The main action is
  `primary`. A button never turns green after saving: `DXSaveButton`'s saved
  state ("✓ Saved", disabled until the form changes, what `DXForm`'s submit
  button does after a successful save) stays in its own variant.
- **Outline buttons / coloured links / `.text-*`** use each variant's *emphasis*
  shade (readable on white), which is also the base `$theme-color`.
- Everything is driven by the **`$dx-variants` map in `resources/css/theme.scss`**
  (one source of truth per variant: solid / soft / emphasis + solid-vs-soft
  button). All pairs are WCAG AA. Full spec + rationale:
  `plans/2026-07-18-semantic-colour-system.md`. Guarded by
  `tests/components/soft-badges.test.ts`.
- Design/review tooling: the **Style guide** (`docs /showcase`) and **Colour
  playground** (`docs /playground`).
- **Charts do NOT read the semantic variables.** Data-viz has its own lists in
  theme.scss, read at runtime by `chartTheme.ts` (#141): `$dx-chart-palette`
  (light FILLS, `--dx-chart-1..8`), `$dx-chart-line-palette` (LINE shades,
  `--dx-chart-line-1..8`, each fill darkened to 3.5:1 on white) and
  `$dx-chart-edge` (`#121419`, `--dx-chart-edge`). The fills share the fruity
  status hues but are only 1.35–2.97:1 on white, so WCAG 1.4.11 non-text
  contrast is carried by the 1px edge on bars/doughnut segments and by the
  line shades on line charts. `applyPalette` sets bar/doughnut
  `borderColor`=edge + `borderWidth`=1, and line `borderColor`=line shade,
  `pointBackgroundColor`=fill, `pointBorderColor`=line shade, area
  `backgroundColor`=fill at 35% — each only when the caller left it unset.
  The **slot order is load-bearing** — slot 1 pinned, slots 2..8 the best
  permutation for adjacent-pair CVD separation (OKLab ΔE ×100, Viénot
  protan/deutan): fills min adjacent 19.56, lines 13.73. Don't reorder, swap a
  hue or hand-edit a line shade without re-running
  `node scripts/validate-chart-palette.mjs` (reads the lists from theme.scss,
  prints the scores and the best order, and fails if a line shade isn't its
  fill darkened to 3.5:1). Sync between the Sass lists, the TS fallbacks
  (`PALETTE_VARS`, `LINE_PALETTE_VARS`, `EDGE_VAR`) and the test expectations
  is enforced by `tests/components/charts.test.ts` (it parses the Sass
  source). The palette cycles after 8 series. Under `data-bs-theme="dark"`
  the fills remap to `$dx-chart-palette-dark` (#145, unchanged: min adjacent
  CVD ΔE 15.09, all ≥5.67:1 on `#212529`), the line shades ARE those dark
  fills, and the edge is `$body-bg-dark` (`#212529`), so dark charts look as
  they did before the edge existed. The `[data-bs-theme="light"]` re-declaration
  shares a mixin with `:root`. Swapping a dark step needs the validation re-run,
  same as the light set. Related: `release.sh` regenerates the AI docs
  (`docs:generate:ai`) before publish because `api-reference.json`/`llms.txt`
  are **gitignored but listed in package.json `files`** — without the regen,
  publish ships whatever stale copy sits on disk.

### CSS Variables Only

**NEVER hardcode colour values**. Always use CSS variables from Bootstrap or theme.scss.

**Good:**
```vue
<style scoped>
.custom-component {
  background-color: var(--bs-primary);
  color: var(--bs-white);
  border-color: var(--bs-border-color);
}
</style>
```

**Bad:**
```vue
<style scoped>
.custom-component {
  background-color: #4f46e5;  /* Never do this! */
  color: #ffffff;
}
</style>
```

### Common CSS Variables

From Bootstrap 5:
- **Colours**: `--bs-primary`, `--bs-secondary`, `--bs-success`, `--bs-danger`, `--bs-warning`, `--bs-info`, `--bs-light`, `--bs-dark`, `--bs-white`
- **Navigation**: `--bs-nav-link-color`, `--bs-nav-link-hover-color`, `--bs-nav-link-active-color`
- **Borders**: `--bs-border-color`, `--bs-border-radius`
- **Spacing**: `--bs-gutter-x`, `--bs-gutter-y`

From theme.scss (custom):
- Any custom variables defined in `resources/css/theme.scss`

### Theme Customisation

All theme customisation goes in `resources/css/theme.scss`:

```scss
// Override Bootstrap variables
$primary: #your-colour;
$secondary: #your-colour;

// Import Bootstrap
@import 'bootstrap/scss/bootstrap';

// Custom styles
.custom-class {
  colour: var(--bs-primary);
}
```

## TypeScript Guidelines

### Type Definitions

Create type definitions in `resources/js/types/`:

```typescript
// resources/js/types/forms.ts
export interface FieldDefinition {
  key: string;
  label?: string;
  type: string;
  placeholder?: string;
  required?: boolean;
  options?: Array<{ value: string; text: string }>;
}

export interface ValidationErrors {
  [key: string]: string[];
}
```

### Component Props

Always define prop types:

```vue
<script setup lang="ts">
interface Props {
  user?: { name: string; email: string } | null;
  pageTitle?: string;
}

const props = withDefaults(defineProps<Props>(), {
  pageTitle: '',
});
</script>
```

## Build Output

When you run `npm run build`, the package creates:

```
dist/
├── dashboard-for-laravel.js       # ES module (for modern bundlers)
├── dashboard-for-laravel.umd.cjs  # UMD module (for older systems)
├── style.css                      # Compiled CSS with theme
└── index.d.ts                     # TypeScript declarations
```

Consuming apps import from the package:
```typescript
import { DButton, DCard, useForm } from '@omnitend/dashboard-for-laravel';
import '@omnitend/dashboard-for-laravel/theme.css';
```

### CSS Build Details

**IMPORTANT**: Always import `theme.css` (the built CSS), not `theme.scss` (the source).

**Why?**
- `dist/style.css` contains **both** Bootstrap theme styles **and** Vue component scoped styles
- Component scoped styles (e.g., `.user-avatar[data-v-xxx]`) are extracted during the Vite build
- Importing `theme.scss` directly gives you only Bootstrap, missing all component styles

**Build Process:**
1. `resources/js/index.ts` imports `../css/theme.scss` at the top
2. Vite builds the JS bundle and extracts all CSS (theme + component styles) into `dist/style.css`
3. Vue's scoped styles from `<style scoped>` blocks are automatically included
4. Final output: Single CSS file with everything needed

**Sourcemap Trade-offs:**
- **Built CSS** (`theme.css`): ✅ Component styles included, ⚠️ Sourcemaps point to built CSS
- **Source SCSS** (`theme.scss`): ✅ Deep Bootstrap sourcemaps, ❌ Missing component styles (breaks UI)

**For debugging Bootstrap variables**, view source files directly in `node_modules/bootstrap/scss/` rather than switching to source SCSS import.

**Package Exports:**
```json
{
  "./style.css": "./dist/style.css",      // Recommended
  "./theme.css": "./dist/style.css",      // Alias (same as above)
  "./theme.scss": "./resources/css/theme.scss"  // Source (for advanced use only)
}
```

## Testing in Consuming Apps

After making changes:

1. **Build the package**: `npm run build` (or use `npm run dev` for watch mode)
2. **In the consuming app**: The changes should be automatically available
3. **If using npm link**: May need to restart the consuming app's dev server
4. **Verify**: Check that components render correctly and types are working

## Important Patterns

### Dynamic Slot Forwarding with Slot Props

**CRITICAL**: When creating wrapper components, you must forward both slot content AND slot props.

**Incorrect** (only forwards content, not props):
```vue
<template>
  <BComponent v-bind="$attrs">
    <template v-for="(_, name) in $slots" :key="name" #[name]>
      <slot :name="name" />
    </template>
  </BComponent>
</template>
```

**Correct** (forwards both content and props):
```vue
<script setup lang="ts">
import { BComponent } from "bootstrap-vue-next";

defineOptions({
  inheritAttrs: false,
});
</script>

<template>
  <BComponent v-bind="$attrs">
    <!-- Dynamically pass through all named slots with their props -->
    <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </BComponent>
</template>
```

**Key Points:**
1. Use `#[name]="slotProps"` to capture slot props from the underlying component
2. Use `v-bind="slotProps ?? {}"` to forward those props to the parent slot
   — keep the `?? {}`. bvn 1.x checks whether a slot has content by calling
   it with NO argument (`isEmptySlot(slots.default)` in BFormCheckbox,
   BFormRadio, BFormFile, BAvatar, BModal, BOffcanvas, BCard, BSpinner), so
   `slotProps` is `undefined`; a bare `v-bind="slotProps"` hands `renderSlot`
   `null` props, and Vue before 3.5.41 throws "Cannot read properties of null
   (reading 'key')" and renders nothing. 0.49.0/0.49.1 broke every DXSwitch
   in an app on Vue 3.5.38 this way. Our own suite runs a newer Vue that
   tolerates `null`, so only the source guard in
   `tests/components/forwarded-slot-without-props.test.ts` catches the bare
   form (0.49.2).
3. Add `inheritAttrs: false` to prevent double attribute binding
4. This pattern is essential for components like dropdowns where the parent passes data via slot props

**Example**: DDropdown must forward the `button-content` slot with its props so that DXDashboardNavbar can pass user data to render the avatar.

### Advanced: Slot Name Prefix Stripping

When forwarding slots with prefixes (e.g., `sidebar-brand` → `brand`), use computed properties for dynamic mapping:

```vue
<script setup lang="ts">
import { computed } from 'vue';
import ChildComponent from './ChildComponent.vue';
import type { ParentSlots } from '../../types/parent';

// Declared slot types (see DashboardSlots / PrefixedDashboardSlots). Types
// only: the forwarding stays dynamic and never lists names.
const slots = defineSlots<ParentSlots>();

// Strip 'sidebar-' prefix from slot names. Values typed as declared slot
// names so the template's `<slot :name>` type-checks.
const sidebarSlots = computed(() => {
  const result: Record<string, keyof ParentSlots> = {};
  Object.keys(slots).forEach(name => {
    if (name.startsWith('sidebar-')) {
      result[name.substring(8)] = name as keyof ParentSlots;
    }
  });
  return result;
});
</script>

<template>
  <ChildComponent>
    <!-- Dynamically forward sidebar-* slots with stripped names -->
    <template
      v-for="(originalName, strippedName) in sidebarSlots"
      :key="strippedName"
      #[strippedName]="slotProps"
    >
      <slot :name="originalName" v-bind="slotProps ?? {}" />
    </template>
  </ChildComponent>
</template>
```

**Benefits:**
- Fully dynamic - no hardcoded slot names
- Scales automatically as new slots are added
- Type-safe with proper slot prop forwarding

**Typing the forwarded slots**: derive them from the child's slot interface
with `PrefixedDashboardSlots<ChildSlots, 'sidebar-'>` (types/navigation.ts).
Without `defineSlots` the forwarded slots are `any`, because vue-tsc cannot see
through a dynamic `<slot :name>`.

**Example**: DXDashboard uses this pattern to forward `sidebar-brand` → `brand` and `navbar-menu-icon` → `menu-icon`.

### Icon Handling

Icons from unplugin-icons work differently in the library vs consuming apps:

**In consuming apps**, icons may need to be registered to avoid tree-shaking if using dynamic icon imports.

**In the library**, icons can be used directly:
```vue
<template>
  <i-bi-x-circle />
</template>
```

## Code Standards

- Use descriptive variable names
- Always use TypeScript for new components
- Use Composition API with `<script setup>` syntax
- Follow Vue 3 best practices
- Document complex components with JSDoc comments
- Keep components focused and single-purpose

### Documentation Examples

**CRITICAL**: All documentation examples MUST use only D* and DX* components.

- ✅ **Correct**: Import from `resources/js/components/base/DButton.vue`
- ❌ **Wrong**: Import from `bootstrap-vue-next`

**Why?**
- Examples demonstrate how consumers use the library
- `docs:dev` loads raw source files - if examples import from `bootstrap-vue-next`, they'll fail (404)
- Examples should only use the public API (D*/DX* components)

**If a child component isn't wrapped:**
1. Create the D* wrapper (e.g., `DCarouselSlide.vue` for `BCarouselSlide`)
2. Export from main index
3. Use the wrapper in examples

**The only place `bootstrap-vue-next` should appear:**
- Inside `resources/js/components/base/D*.vue` wrapper implementations

## Version Management

Releases go through **`npm run release <version>`** (`scripts/release.sh`), not
by hand. It builds, runs the headless suite and `vue-tsc`, bumps `package.json`
+ `package-lock.json`, commits, tags, pushes, creates the GitHub release and
publishes to npm — then *verifies all four artifacts exist* rather than trusting
exit codes. Packagist picks up the tag on its own.

Two things to do first, both enforced by its preflight:

1. **Cut the CHANGELOG.** Retitle `## [Unreleased]` to `## [<version>] - <date>`
   and add a fresh empty `## [Unreleased]` above it. The script reads that
   section as the release notes (tag annotation *and* GitHub release, so they
   can't disagree) and refuses to release without it — 0.39.1 shipped with no
   entry at all, back when nothing checked. Automating the cut is #178.
2. **Be logged in to npm as the package owner.** The designated publishing account is the sole
   owner of `@omnitend/dashboard-for-laravel`; other accounts fail with a
   confusing `E404 Not Found` on PUT rather than a permission error, because npm
   returns 404 for scopes you can't write to. `npm whoami` tells you who is
   logged in *now*, which is not evidence about who published previously — use
   `npm owner ls` for that.

**It is resumable: if it stops half-way, run the exact same command again.**
Every step checks whether it has already happened and skips if so, and the
confirmation prompt shows real state (`[done]`/`[todo]` per step) rather than a
fixed list. This matters because the irreversible steps come last, so a denied
SSH prompt or a dropped OTP used to leave the version bumped, committed, tagged
and pushed with nothing published — and re-running died at `npm version`. Both
0.39.1 and 0.40.0 wedged that way before #173.

The script is interactive (a confirm and npm's OTP), so an **agent cannot run
it** — prepare the release and hand the command to James.

Checking whether a publish landed: read it UNCACHED, and give it a minute.
Both the npm CLI and the registry's CDN serve a stale document for a while
after a successful publish, so a plain `curl` of the registry is as stale as a
cached `npm view` — that is what `release.sh`'s own verify step hit for
0.42.0, 0.42.1 and 0.42.2 (each reported "✗ npm has …" and each was in fact
published). Since #184 the script reads
`npm view @omnitend/dashboard-for-laravel@<version> version --prefer-online`
(`scripts/release-npm-check.sh`, used by both the resume check and the final
verify). A minute of retries was not always enough (0.44.0 reported ✗ and
was live 10 s later), so since #203 the verify asks for three minutes and
also reads the registry document (no-cache header, cache-busting query,
`curl -q`) for the version in BOTH `versions` and `time` (an unpublished
version keeps its `time` entry), counting either source; a ✗ now means three minutes of
misses from both. Even that is not proof of failure: 0.49.0 and 0.49.1 both
reported ✗ and were live when checked by hand a few minutes later, so check
before re-running. The stub harness for all of this is
`bash scripts/test-release-npm-check.sh` (about three and a half minutes, real time;
not in vitest, which cannot run bash). Checking by hand, use the same command (or `curl`
with `-H 'Cache-Control: no-cache'` and a `?t=$(date +%s)` query) and give it
a minute. If a re-run's publish step fails with "cannot publish over the
previously published versions", that is itself the proof it landed.

**The script refuses any branch but `main`, and git allows one worktree per
branch.** If an agent worktree has `main` checked out, the primary checkout
cannot switch to it ("'main' is already used by worktree at …"): release from
that worktree after `git pull --ff-only`, or remove it if it is clean. 0.44.0
was released from one.

**Folding several PRs into an already-cut release section** (0.44.0 was cut
for one PR, then four more were merged into it): resolve each CHANGELOG
conflict by moving the PR's `[Unreleased]` entries into the cut section, and
take everything below that section from `main`, not from the PR branch. A
branch older than a sibling PR does not have that PR's history edits, and
copying its lower history deleted #197's 0.39.1 section from the #198 merge
until the diff against `main` showed it. Check each resolution with
`git diff origin/main -- CHANGELOG.md` (only the PR's entries should appear),
and drop entries a later PR reworded so they are not listed twice.

**`npm run test:headless` does not rebuild `dist` first** (its `pretest:headless`
hook does not run with this npm config), and the browser tests read `dist`. A
run after a source or CSS change can therefore test the PREVIOUS build and
pass or fail for the wrong reason (a #191 review fix was briefly "tested"
against a leftover mutant's CSS). Run `npm run build` before trusting a
headless run.

## Common Tasks

### Adding a New D* Wrapper Component

1. Create file in `resources/js/components/base/DNewComponent.vue`
2. Import Bootstrap component and wrap it
3. Add dynamic slot forwarding and attribute inheritance
4. Export from main index file
5. Build: `npm run build`
6. Use in consuming apps: `import { DNewComponent } from '@omnitend/dashboard-for-laravel'`

### Adding a New Composable

1. Create file in `resources/js/composables/useNewFeature.ts`
2. Define TypeScript interfaces
3. Implement composable function
4. Export from main index file
5. Build: `npm run build`

### Modifying Theme

1. Edit `resources/css/theme.scss`
2. Build: `npm run build`
3. Changes will be in `dist/style.css`
4. Consuming apps will get updated styles on next build

## Known Issues and Solutions

### Testing gotchas (vitest browser mode)

Four things that cost real time and aren't derivable from the code:

- **Tests run in a real browser, so `node:fs` doesn't exist.** A test that reads
  a build artefact must import it through Vite — `import css from '../../dist/style.css?raw'`
  (see `scoped-deep-styles.test.ts`, `bundle/icon-font.test.ts`). Using `node:fs`
  doesn't error usefully; vitest just reports **"no tests"**, which reads like a
  glob problem and isn't.
- **bvn's option list only mounts once the user *types*.** Querying
  `[role="option"]` after `.focus()` or a click on the chevron returns `[]` even
  though `aria-expanded="true"` and the menu is visibly open in a screenshot.
  Drive it with `userEvent.click(input)` + `userEvent.fill(input, '…')`.
- **A localStorage per-page preference makes DXTable tests order-dependent.**
  `getInitialPerPage` prefers a stored value over the `perPage` prop, so a test
  that changes per-page silently breaks a *later* test's `:per-page="20"`. Clear
  `dxtable-perpage-<url>` (default key: `dxtable-perpage-table`) in a
  `beforeEach`. This is a real product wart too — see #124.
- **`render` stubs `Transition` and `TransitionGroup`** (Vue Test Utils'
  defaults, under vitest-browser-vue), so anything bvn shows or hides through
  a transition never finishes: an orchestrated toast or modal never gets
  `.show`, never emits `hidden`, and the DOM holds `<transition-stub>` /
  `<transition-group-stub>`, which also breaks child selectors such as
  `.toast-container > :last-child > .toast`. It looks like a bvn bug (it
  happens on every bvn version). Pass `{ global: { stubs: { transition:
  false, 'transition-group': false } } }` as `render`'s second argument
  (`tests/composables/useToast.test.ts`). The same stub swallows
  attributes on a component whose bvn root IS a `<Transition>` (BAlert): a
  test of attributes falling through to the root needs `transition:
  false` too, or it reads `<transition-stub>` (#226).

**The Vue floor run (#266).** `npm run test:vue-floor` runs the whole
browser suite with `vue`, `vue/server-renderer` and the `@vue/*` runtime
packages aliased to the `vue-floor` dev dependency (`npm:vue@3.5.13`, the
oldest `^3.5.13` allows; pinned EXACT; npm writes a caret). The COMPILER
stays the dev Vue, as it is for consumers of `dist`.
`tests/unit/vue-runtime-version.test.ts` fails unless the page really runs
the floor, so the run cannot silently become a second dev run. If the peer
floor is raised, bump the alias with it. A fix for a runtime-version bug
(0.49.2's `slotProps ?? {}`) should be watched going red HERE: with the bare
`v-bind="slotProps"` back, the floor run fails 24 tests, the dev run only
the source-pattern guard. A dependency that starts importing an `@vue/*`
package not in the alias list would load a second Vue: check the floor
cache (`node_modules/.vite-vue-floor`) holds one `version = "3.5.13"`.
Build first, as with every local run.

**macOS hides Linux text layout.** CI's Linux Chromium rounds glyph
advances per font size (text width grows in steps, not in proportion to the
size); macOS positions glyphs fractionally, and
`--disable-font-subpixel-positioning` does not change that on macOS. Any test
or code that measures text can pass locally and fail on CI (DXStatCard's fit
did, 8 tests). `npm run test:linux -- <files>` (`scripts/test-linux.sh`; needs
Docker, ~2 GB image the first time) runs vitest against Linux Chromium in
Playwright's Docker image of the installed playwright-core version, through
`DX_PLAYWRIGHT_WS_ENDPOINT` in vitest.config.ts. Build first. The image is
arm64 on this Mac and CI is x86, so it narrows the gap rather than closing it.

**An `<input>`'s `clientWidth` excludes its padding from Chrome 159**
(Playwright 1.65): a 200px input with 16px padding reads 166 there and 198
in Chrome 141; a `<div>` reads 198 in both. A width check on an input
compared with a token (`DXField-PasswordLayout.test.ts`) went red on the
bump with rendering unchanged. Measure an input with
`getBoundingClientRect().width` (minus the computed borders for the old
`clientWidth` meaning), which is the same in every browser version.
Playwright is pinned EXACT for this reason: its Chromium moves with it.

**A vitest test that times out is NOT stopped**: its remaining
`userEvent` actions run on in the next tests' DOM and fail THEIR
assertions (a phone-menu Tab walk's leftover key presses failed two
later focus tests under load). Give a long interaction loop its own
timeout and stop it once a later test has started (`pressFor` in
`DXDashboard.phone-menu.test.ts`). When a test fails right after one
that timed out, suspect the timeout first.

And the rule that matters most: **watch a new test fail against the unfixed code
before trusting it.** Two tests in the 0.24 run passed for the wrong reason and
certified live bugs as fixed — one swapped the form object where DXTable actually
mutates one in place, the other gave fixture rows both keys where real rows carry
one. Revert the fix, confirm red, then restore.

### `npm test` does NOT type-check — run `npm run typecheck` after any TS change

The `pretest*` hooks run **`build:lib`** (`vite build` = esbuild, which strips
types without checking them), so a green `npm test` / `npm run test:headless`
says **nothing** about TypeScript correctness. A `vue-tsc` error (e.g. spreading
a generic type param) sails straight through the suite and only fails the CI
**typecheck** step. Always run `npm run typecheck` yourself after touching `.ts`
/ `<script setup>` — the test suite won't catch it (bit us bumping `useForm` in
#150, 2026-07-19).

`typecheck` also compiles **`tests/types/`** (its own tsconfig, #219): type-level
guards such as the DXDashboard slot fixtures (`@vue-expect-error` misuses plus
an exact slot-name `Equal`). Vue types `$slots` with a string index, so vue-tsc
NEVER flags an unknown slot name, even with `strictTemplates`; pin slot names
with a fixture instead. Three traps: a `.ts` fixture with the same base name as
a `.vue` beside it is silently skipped by vue-tsc; vue-docgen-api reads
`defineSlots` interface members with BARE keys in place of the template's
`@slot`/`@binding` comments (dropping binding types), so slot interfaces quote
their keys; and a generic SFC's type is a function, so `InstanceType<typeof
C>['$slots']` does not compile (read slots the way `DeclaredSlotNames` in
`DXDashboardSlotNames.fixture.ts` does: match `(props, ctx?: { slots; attrs;
emit })`, with `attrs`/`emit` named). Only DXDashboard's `defineSlots` is
load-bearing for slot NAMES: vue-tsc infers the navbar's and sidebar's slots
from their templates. `defineSlots` catches a `<slot>` the interface lacks but
not an interface member with no `<slot>`; `tests/types/DXDashboardSlotDrift.test.ts`
(vitest, reads the SFCs `?raw`) catches that. `DXDashboardNavigationItem.fixture.vue`
pins the generic item inference.

Related, from the same chronically-red-CI fix: **the `pretest*` hooks must run
the font-extract step, not a bare `vite build`.** Vite always inlines the icon
woff2 in lib mode; the `build:lib` script (`vite build` + `extract-icon-font.mjs`
+ the charts build) is the one true "build the shipped artifact" step, shared by
`build` and all `pretest*` so tests exercise the *extracted* stylesheet the #77
guard expects — never re-inlined by a stray `vite build`.

**LOCAL trap: the `pretest*` hooks do NOT run on this machine.** `~/.npmrc`
sets `ignore-scripts=true` (supply-chain hardening), and that also skips
`pre`/`post` hooks on explicit `npm run` — so a local `npm run test:headless`
tests **whatever stale `dist/` is on disk** (the bundle guards go vacuous or
fail against the previous build; caught 2026-07-20 when the #132 axios guard
"failed" against a pre-fix dist). Locally, always `npm run build:lib` before
the test run (release.sh now does this explicitly). CI is unaffected (hooks
run there). Explicitly-named scripts themselves still run — only their
`pre`/`post` companions are dropped.

**A test that reads a GENERATED, gitignored artifact must regenerate it in a
vitest `globalSetup`, not assume it's on disk.** `tests/docs/llms-txt.test.ts`
(#136) reads `docs/public/llms.txt` via Vite `?raw`, but that file is generated
by `docs:generate:ai` and gitignored (shipped only via the `files` list). The CI
test job builds `dist` (so `dist`-reading guards like the icon-font test work)
but does NOT generate the docs, and local `ignore-scripts` skips the pretest
hook — so the file was stale/absent and the guard went **red on CI while green
locally** (where `docs:build` had run). Fixed with `tests/global-setup.ts`
(wired via `test.globalSetup` in `vitest.config.ts`), which regenerates it (~0.6s)
before the browser suite. Cost a CI-red at the v0.34.0 merge, 2026-07-21. Any
future test reading a generated artifact should do the same — don't rely on
`dist`-style pretest builds to cover docs-derived files.

### The icon webfont must never be inlined again (#77)

`dist/style.css` used to be ~191 KB gzip, and **137 KB of that was one base64
font** — 72% of the stylesheet, carried by every consumer whether or not they
ever rendered a glyph.

The trap: **Vite ALWAYS inlines CSS-referenced assets as data URIs in library
mode.** `build.assetsInlineLimit` is documented as *ignored* when `build.lib` is
set, so setting it to `0` does nothing (this was tried). And base64-inlining a
woff2 is pathological — the format is already Brotli-compressed, base64 inflates
it by a third, and gzip recovers none of it.

`scripts/extract-icon-font.mjs` runs after `vite build`, writes the font out to
`dist/assets/bootstrap-icons-<hash>.woff2`, and rewrites the `url()`. Stylesheet
drops to **~53 KB gzip**, and the browser fetches the font **only when a `.bi-*`
glyph actually renders** — verified against the built docs: a page with icons
fetches it, pages without icons don't.

Nothing changes for consumers: a bundler resolves the relative `url()` out of
`node_modules`, a plain `<link>` resolves it next to the stylesheet.

The theme's bundled text fonts (Maven Pro, Poppins) go through the same
script; see "Typefaces" under Styling Guidelines.

Guarded by `tests/bundle/icon-font.test.ts`, because the failure mode is
**silent** — re-inlining still works, it just quietly triples the CSS again.
Don't "simplify" the build script away.

### The UMD build must not reference `process` (#271)

bootstrap-vue-next's console helper reads `process.env.NODE_ENV`, which
throws in a page with no bundler. `umd-node-env.ts` (a Vite plugin used
by both configs) replaces it with `"production"` in UMD output only and
fails the build if any other `process.env` read remains there. Do not
move this to Vite's `define`: that would also rewrite the ES build, which
bundlers consume and resolve against the consumer's own mode. Pinned by
`tests/bundle/umd-script-tag.test.ts`, which loads the UMD in an iframe
with no `process` global and mounts a DButton.

### Tree-Shaking Icons

**Issue**: Dynamic icon imports get tree-shaken by Vite
**Solution**: In consuming apps, create an icon registry with explicit imports to prevent tree-shaking

### Slot Forwarding Not Working

**Issue**: Wrapper component doesn't forward slots from parent
**Solution**: Use dynamic slot forwarding pattern: `<template v-for="(_, name) in $slots">`

### CSS Variables Not Working

**Issue**: Hardcoded colours in components
**Solution**: Always use `var(--bs-*)` CSS variables, never hardcoded hex values

### Overriding Bootstrap Vue Next component styling (theme.scss)

Two non-obvious gotchas when restyling BVN components in `theme.scss` (proven
during the v0.8.0 toast restyle and sidebar accordion):

- **Toast variants use Bootstrap's `.text-bg-*` helper, which is `!important`.**
  BVN maps `useToast().create({ variant })` to `.text-bg-{variant}`, and
  Bootstrap's `.text-bg-*` helpers set `background-color`/`color` with
  `!important` by design. So overriding a toast's variant background REQUIRES
  `!important` (a more-specific selector alone loses). This is the standard way
  to override a Bootstrap utility/helper, not a hack. The clean long-term route
  (no `!important`) is to wrap `useToast().create()` so `variant` becomes a
  custom class + theme via `--bs-toast-*` vars — tracked as an issue.
- **BVN wraps each toast in a `<span>`, defeating Bootstrap's toast spacing.**
  Bootstrap's built-in `.toast:not(:last-child)` gap doesn't apply because the
  toasts are no longer direct children of `.toast-container`. Put the gap on the
  `.toast` itself (`margin-bottom`), not on the fragile span wrapper.
- **CSS grid `0fr→1fr` collapse + Bootstrap `.nav` reflow.** `.nav` is
  `flex-wrap: wrap`; while a grid row collapses toward height 0, a wrapping
  flex-column can't stack its items in the tiny height and wraps them into
  side-by-side columns — a visible reflow flash. Add `flex-wrap: nowrap` to the
  collapsing list. (See `DXDashboardSidebar.vue`.)
- **A `<style scoped>` `:deep()` block on a `D*` wrapper whose ONLY root is the
  BVN component is INERT in consumer builds.** The scope-id (`data-v-x`) isn't
  reliably forwarded onto BVN's rendered root across the wrapper→BVN boundary,
  so `[data-v-x] .bvn-internal` matches no host once bundled — the CSS ships in
  `dist/style.css` but does nothing (bit us on #53/#54; the fix "worked" in the
  docs build yet was inert for a consumer). **Fix:** wrap the BVN component in a
  real element the wrapper owns and anchor the rules on it —
  `<div class="d-autocomplete"><BAutocomplete/></div>` +
  `.d-autocomplete :deep(…)`. A plain-element root always carries the scope-id.
  For popup/menu content BVN can **teleport** out of the component (e.g.
  `teleportTo`), even a real host won't help — put those rules in the **global**
  theme.scss (`.b-autocomplete-content { … }`), which applies regardless of
  teleport (#59). **Verify BVN-styling fixes at the DOM level** (dump the
  rendered DOM, confirm the scope-id lands on a host containing the target) or
  in a real consumer bundle — the docs Astro/Vite dev build can forward the
  scope-id and give a false-positive screenshot that a consumer's production
  Rollup build won't reproduce. Prefer driving `--bs-*` component variables
  (e.g. `--bs-btn-*`) over raw properties when restyling a BVN control.
  **Guard**: `tests/components/scoped-deep-styles.test.ts` renders every known
  `:deep()` site from the **built `dist/` bundle** and asserts the scope-id
  actually reaches the targeted element, plus a coverage check that fails if a
  new scoped `:deep()` shows up in any component that isn't in its
  `KNOWN_DEEP_TARGETS` list. A #58 audit against `dist/` found the current
  sites (DAutocomplete, DXField's switch, DXTable's `tbody tr`/`.pagination`,
  DXStatCard, DXDashboardSidebar's `.nav-link`) all forward correctly — even
  ones whose own template root is a `<B*>`/`D*` **component**, not a plain
  element (DXTable's root is `<DContainer>`, DXStatCard's is `<DCard>`) — so a
  component-only root is not an automatic failure; only DOM-level testing
  against the real build tells you either way. When adding a new `:deep()`
  rule, add it to `KNOWN_DEEP_TARGETS` and a DOM-level assertion in that file
  (rebuild first — the test reads the scope-id straight out of `dist/style.css`
  so it self-updates across unrelated style edits, no hardcoded hash).

### Bumping the vitest browser-mode family (vitest / @vitest/browser / @vitest/browser-playwright)

**Issue**: These three share a *tight, exact-version* peer cycle
(`@vitest/browser-playwright` peer-requires `@vitest/browser` **and** `vitest`
at the same exact version, and vice-versa). `npm install vitest@<new>` alone —
even listing all three with a caret — fails with `ERESOLVE` because npm clings
to the already-installed older version of one family member. Compounded by the
global `~/.npmrc` `min-release-age` (`before=<date>`), which can *hide the
newest patch of just one* of the three from the resolver, so npm can't assemble
a consistent set and the conflict looks inexplicable.

**Solution**:
1. Pick a patched version whose release of **all three** predates the
   `min-release-age` cutoff (check `npm config get before`; a version published
   after it is invisible to the resolver). Newer ≠ installable.
2. `npm uninstall vitest @vitest/browser @vitest/browser-playwright` first, then
   `npm install -D vitest@<v> @vitest/browser@<v> @vitest/browser-playwright@<v>`
   at the **same** version. The uninstall breaks the cyclic pin; the fresh
   install resolves cleanly. (`vitest-browser-vue` has a loose `^4.0.0-0` peer
   and rides along.)
3. If that install fails (ERESOLVE, or ETARGET because a version is still
   inside the cooldown), the uninstall has ALREADY removed the three from
   `package.json`: `git restore package.json package-lock.json && npm install`
   before anything else.

**The astro family has the same cyclic pin** (`astro` ↔ `@astrojs/mdx` /
`@astrojs/vue`, with `@astrojs/markdown-remark` as astro's peer): bumping
astro alone fails with ERESOLVE. Uninstall all three, then install them
together (0.47.4 audit: astro 7.3.8, mdx ^8.0.3, vue ^7.0.3). Keep astro
pinned EXACT (see the next section); `npm install` writes a caret.

**A "dev-only" Vue bump changes the published bundle.** `vue` is a dev
dependency here, but it is the compiler that builds `dist`. 3.5.25 → 3.5.44
changed how a `v-if` branch key reaches a `<slot>`: it is now `renderSlot`'s
sixth argument, which only runtimes 3.5.40+ read, while the peer floor is
`^3.5.13` (older runtimes ignore it; harmless while every such slot's sibling
branches differ by type or key). After a Vue, Vite or plugin-vue bump, build
`main` in a worktree and diff `dist` file hashes; read any changed JS before
calling the bump inert.

### Bumping a dev dep that raises the Node floor (learned on Astro 5→7, #7)

A major dev-tooling bump can break CI in two non-obvious ways at once — the
Astro 5→7 bump did both, going red on `npm ci` before any test ran:

1. **Node floor.** Astro 7 requires **Node ≥ 22.12**, but the workflows ran Node
   18/20 → `npm ci` fails to even install. Bump every workflow's Node:
   `.github/workflows/test.yml` matrix to `[22.x, 24.x]`, `docs.yml` to `24`.
   (`docs.yml` runs `astro build`, so it *must* satisfy the floor or the Pages
   deploy fails after merge.)
2. **npm-version lockfile mismatch.** This Mac's `~/.npmrc` has a
   `min-release-age` cutoff, and the local **npm 11** (Node 24) writes a
   `lockfileVersion 3` lock that CI's **npm 10** (Node ≤22 default) rejects as
   out of sync (`npm error Missing: esbuild@… from lock file`) even though the
   entries are present — npm 10 and 11 disagree on how optional platform deps
   are recorded. Fixes: (a) add `- run: npm install -g npm@11` before `npm ci`
   in CI so every leg reads the lock the same way (no-op on Node 24), and
   (b) **regenerate the lock without the cutoff** — `npm install --userconfig
   <~/.npmrc minus the min-release-age line>` — so the full optional-deps tree
   is recorded. To keep the cooldown while regenerating, **pin the dep exact**
   (e.g. `"astro": "7.0.5"`, not `^`) so the clean install doesn't drift to a
   too-fresh version.

Verify with a real `npm ci` (not just `npm install`) using a clean, cutoff-free
config before pushing — `npm install` reports "in sync" locally while CI's
`npm ci` still fails.

## MCP Server - AI-Agent-Friendly Documentation

This project includes an MCP (Model Context Protocol) server that provides AI agents with structured access to documentation.

**Setup:** See [MCP_SERVER.md](MCP_SERVER.md) for complete setup instructions.

**Available Tools:**
- `list_components` - List/filter components by category or tag
- `get_component` - Get detailed API for a specific component
- `search_components` - Search components by keyword
- `get_guide` - Retrieve installation, forms, theming, typescript guides
- `get_overview` - Get complete llms.txt overview
- `get_docs_map` - Get hierarchical documentation structure

**Usage:**
```bash
npm run mcp  # Start MCP server
```

**Auto-Generated Files:**
All documentation files are auto-generated and kept in sync:
- `/llms.txt` - AI discovery standard (llmstxt.org)
- `/api-reference.json` - Machine-readable component API
- `/docs-map.md` - Hierarchical documentation overview

Run `npm run docs:generate:ai` to regenerate these files.

## Resources

- [Bootstrap Vue Next Documentation](https://bootstrap-vue-next.github.io/bootstrap-vue-next/)
- [Vue 3 Documentation](https://vuejs.org/)
- [Vite Documentation](https://vite.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/)
- [MCP Documentation](https://modelcontextprotocol.io/)
- Do not add "Generated with Claude Code" to commit messages (too noisy)