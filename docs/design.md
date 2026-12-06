# CiteLadder design

The signed-in app's visual reference: tokens, layouts and one entry per
component family. The app follows the look the owner approved
([AR](decisions.md#app-design-ar-owner-2026-11-20-unless-dated)): HeroUI's
tokens, surfaces and controls on CiteLadder's corner radii, in the flat panel
look (owner, 2026-11-28, #1304): the content column flush beside the sidebar on
white paper, cards drawn by a hairline with no shadow, and a card with a head
drawn as a tray.

**Scope.** Tokens live in two layers. A `--ramp-*` block holds every literal
colour once, named by hue and lightness; only the token files read a ramp step.
Roles alias ramp steps, and each surface and theme re-points the same role
names. [`globals.css`](../frontend/apps/app/src/globals.css) only imports the
shared and app sheets, each under the source size limit:
[`tokens-ramps.css`](../frontend/apps/app/src/tokens-ramps.css) (ramps and
base), [`tokens-roles.css`](../frontend/apps/app/src/tokens-roles.css) (the
`@theme` roles), [`tokens-modes.css`](../frontend/apps/app/src/tokens-modes.css)
(the dark twin and the app's `:root:not([data-public-surface])` re-points,
the flat panel look included), `app-utilities.css` and `app-rules.css`. A rule
for one primitive's element lives in a sheet that primitive imports, so it
loads with it. [`public-surface.css`](../frontend/apps/app/src/public-surface.css)
holds the website and docs blocks (`[data-public-surface]`,
`[data-marketing-surface]`, the landing-page product screens) and the ramp
steps only they read. Only the marketing and docs entries import it, so the
app's eager CSS never carries them. A new colour is a ramp step plus a role,
never a literal at the call site; a website-only colour goes in
`public-surface.css`.

## Design values

Every design value comes from a role token (AR-26): colour, type (size, line
height, weight, tracking), spacing, size, radius, shadow, z-index, opacity and
motion. A stylesheet may hold a raw size, z-index, line-height or duration
that appears once in that sheet (AR-26); a value repeated in one sheet is a
`:root` variable. A raw value elsewhere, or a token class put straight on an element by a page,
lets a later design change miss that page, so the page drifts. Atomic order:
role tokens (the colour layers above and the type ladders below), then the
primitives in `components/ui`, which alone turn roles into classes, then
screens, which compose primitives and pass content. A look a screen needs adds a
role token (and a primitive prop if a screen needs to choose it), never a raw
value; a size only one primitive uses stays a plain value inside it.

The lint enforces this and fails CI (`vp lint`; config in
[`vp-shared-config.ts`](../frontend/vp-shared-config.ts)):

- **`shadcn/*`** ([`@shadcn/lint`](https://github.com/shadcn-ui/lint)):
  no palette colours, no arbitrary values outside `components/ui` (class
  constants included), no
  inline styles beyond a literal object of custom properties (the rule's
  default; no option is enabled), no classes the theme cannot generate, no unreadable or
  restyling `className` on a `components/ui` primitive. Each subdomain's
  theme is the `components.json` nearest the file.
- **`design/*`** (the [local plugin](../frontend/scripts/design-lint/plugin.mjs)):
  `plain-element` (outside `components/ui`: a plain element's `className`
  carries layout structure only, with no spacing, size, colour, type, shape,
  effect or motion class, no `*Classes()` helper and nothing unreadable; a
  `components/ui` element takes no margin, width or size step; any other
  component's `className` is held to the plain-element check; a `style` key
  sets no role property; and no element spreads forwarded props or an object
  holding `className` or `style`), `reset-survivor` (`leading-<n>`,
  `text-<role>/<n>`, `z-<n>`, `opacity-<n>`, `duration-<n>`, `delay-<n>`),
  `colour-literal` (a hex or colour function in any string),
  `monochrome-colour` (`white`/`black`), `surface-variant` (a
  `site:` or `[[data-public-surface]_&]:` variant outside `components/ui`),
  `arbitrary-breakpoint` (a `min-[…]:`, `max-[…]:` or `@[…]:` variant; use a
  named breakpoint or container size), `static-class` (a `className` template
  literal with expressions: a variant is a lookup map of whole class names or
  `cn()`), `raw-media` (outside `components/ui` and the website, an `<img>` or
  a sized `<svg>`: logos and engine marks render through `BrandMark`, sized
  from the icon roles and never taller than their line, so a mark cannot set a
  row's height; an engine named in a chip, cell, axis or option is
  `EngineLabel`, its mark then its name) and `astro-class` (value classes in Astro markup).

There is no suppressions file and no baseline: a finding is fixed at its
source, by a role token or a primitive prop. No
inline `oxlint-disable` may name a `design/` or `shadcn/` rule (the comment
check rejects it). A fixture in `frontend/scripts/design-lint/canary` must trip
every rule (`scripts/frontend/design-lint.test.mjs`).

`pnpm check:policy` adds WCAG AA contrast of token pairs (every
`--text-color-*` role on the grounds of its palette at 4.5:1, marks 3:1, both
themes), the app's Tailwind `@source` list and the CSS value rule
([`design-system-css-values.mjs`](../frontend/scripts/design-system-css-values.mjs)),
and fails on: a globals rule keyed on an ancestor section or dialog (a
[composition](#composition) break, AR-25); a token declared twice in one scope
of one bundle; a token or `@utility` nothing reads; an app sheet selecting a
primitive's `data-*-variant` value from an ancestor; and a stale
`lib/merge-roles.gen.ts`
([`design-system-tokens.mjs`](../frontend/scripts/design-system-tokens.mjs),
[`design-system-merge-roles.mjs`](../frontend/scripts/design-system-merge-roles.mjs)).
The CSS value rule reads every `.css` file and Astro `<style>`, the app
sheets' rule blocks included. Outside `@theme`, `@keyframes`, `@font-face` and
`@property`, a colour, type, font-family, z-index, opacity, motion, shadow,
spacing, size, radius or border-width value holds no hex, named colour,
colour function, `px`/`rem`/`em`/`ms`/`s` length, bare z-index, weight,
line-height or opacity number, font name, `--ramp-*` read or raw `var()`
fallback; a length, z-index, weight, line-height or opacity number that
appears once in its stylesheet passes, and the second use fails. Tokens, keywords, `0`, opacity `1`, unitless multipliers,
percentages and gradient stops pass; `forced-colors` and
`prefers-reduced-motion: reduce` blocks are exempt. A custom property is a
token only in a token file or a rule on `:root` itself (attribute and
`:not()` suffixes, no descendant); anywhere else it is checked like any value. The token files (the sheets `globals.css` imports, and `public-surface.css`) alone
read the ramps.

The same rule reads the boot shell's `<style>` in `apps/app/index.html`, so the
cold-load frame reads the live mode tokens (Tailwind keeps a theme variable the
page names in `var()`) and cannot drift from the shell it stands in for.

Screens and pages hold no raw size or colour; a `components/ui` primitive holds
no raw colour, and a raw size only where that component alone uses it: a value
two components or pages share is a role, and a component built from another
primitive composes it instead of sizing it (AR-26). The screen value rule
([`design-system-screen-values.mjs`](../frontend/scripts/design-system-screen-values.mjs))
reads every app source outside `components/ui` and the website: a string or
template part holds no non-zero `px`/`rem`/`em` length, and `strokeWidth`,
`strokeDasharray`, `fontSize` and `r` take a named constant (chart geometry
lives in [`chart-geometry.ts`](../frontend/components/ui/chart-geometry.ts),
media queries in [`breakpoints.ts`](../frontend/lib/breakpoints.ts)). Tailwind
scale steps (`gap-2`) and computed values (`${x}px`) pass. A new size role is a
`--spacing-*` or `--container-*` token; `pnpm gen:merge-roles` regenerates
the tailwind-merge lists from the `@theme` blocks; the two never share a name, because `w-<name>` resolves to the
spacing role first.

The website (marketing and docs) composes the same primitives, and its own
blocks are `cl-*` classes whose CSS, in the side sheets the marketing and docs
entries import or an Astro `<style>`, reads role tokens. A variant is a data attribute or a lookup map of
whole class names, never a class built from a template. In that CSS a
declaration holds a token, a keyword, `0`, an opacity toggle, a percentage,
`fr` or container and viewport units, a gradient stop or angle, or a unitless
multiplier; anything else is a token. A dimension one block alone uses is a
token in the `:root` block at the top of that block's sheet. Text recipes shared by
blocks (`cl-section-title`, `cl-heading`, `cl-lead`, `cl-body`, `cl-note`) live
once in `site-base.css`; a block's own class carries only what differs.

## Tokens

Values live in [`tokens-ramps.css`](../frontend/apps/app/src/tokens-ramps.css) and [`tokens-roles.css`](../frontend/apps/app/src/tokens-roles.css): HeroUI's
zinc neutrals and shadows in the app's light theme and on the website (AR-1).
The app's dark theme is neutral grey, matched to the Claude Console's dark
(AR-33, owner, 2026-11-27):
window and sidebar `ground` #121212, the content `page` #191919, cards,
overlays and `well` fields #1e1e1e with `rule` #252525 as the hairline and
card edge, hover fills #252525, the current nav row #353535, text #efefef and
secondary text #9e9e9e, placeholders #8c8c8c and the scroll thumb #696969.
Secondary text and placeholders sit one step lighter than the reference
(#9c9c9c, #787878) so they pass AA on every fill. Our orange, accent and status
hues stay. The website keeps its own dark.

| Token                    | Use                                                     |
| ------------------------ | ------------------------------------------------------- |
| `ground`                 | window and sidebar                                      |
| `page`                   | the content column's paper                              |
| `panel`                  | cards, overlays, controls on the paper                  |
| `raised`                 | secondary buttons, menus                                |
| `raised-2`               | hover and press fill, disabled field                    |
| `well`                   | fields in a surface, quoted material, table group rows  |
| `state-hover`            | row and quiet-control hover                             |
| `state-selected`         | tags, keyboard hints, value tokens                      |
| `state-fill`             | controls in a surface, segmented tray, rail current row |
| `rule`                   | every hairline                                          |
| `control-line`           | draft edge, chart strokes, link underlines              |
| `control-edge`           | checkbox, radio and off-switch edge, 3:1 on its fill    |
| `ink`, `ink-soft`        | values, titles, row names; plain body prose             |
| `ink-2`, `faint`         | heads, labels and metadata, icons; absence and `·`     |
| `ink-placeholder`        | field placeholders, 4.5:1 on `well` and `well-hover`    |
| `mark-ink`, `mark-ink-2` | a fill, edge or shadow drawn in the ink colour          |
| `accent`                 | "you, here" and focus                                   |
| `primary`                | every action fill, white text                           |
| `edge-card`              | the card's hairline edge (no card shadow, either theme) |
| `tray`                   | a headed card's frame and head fill                     |

Text colours live in `--text-color-*` (`ink`, `ink-soft`, `ink-2`, `faint`, `ink-placeholder`,
`accent-text`, `on-ink`, `on-primary`, `nav-ink`), so `text-ink` exists and
`bg-ink` does not; SVG text reads them through `--fill-*`. Three roles keep a
distinct value only on the website: `rule-strong`, `chart-grid` and
`state-pressed` (the app binds them to `control-line`, `rule` and
`state-selected`). Status colours (`positive`, `negative`, `warning`, `info` and their
`-wash` fills), `accent-text`, `accent-wash` and the data series keep their
values in the app token sheets. A status colour appears only beside a glyph and a
word, never as a large fill. Two exceptions (owner, 2026-11-22): a Site health
page score, printed in `negative` below 50 and `warning` below 80, and
Perception › Brand's sentiment donut and attribute bars (AR-19). Data: `data-you` is the accent, `data-rival-1`
to `-4` ink then cool hues in rank order, `data-other` the grouped rest.
The Search Console metric tiles print white figures (`metric-ink`) on their
clicks and CTR fills, below 4.5:1 (owner, 2026-11-25); the contrast check
measures `metric-ink` only on the impressions fill.

## Type

Sans (Switzer, owner 2026-11-28, #1304) for words and numbers alike, numbers in its tabular
figures (dates, counts, prices, URLs too); the website sets its metric figures
in mono. Mono (JetBrains Mono) only for literal
code: API keys, code blocks, raw IDs and keyboard hints. Weights 400 and 500 only; the app's dark asks for every weight 50 lighter
(350 and 450: light text on dark reads heavier), but the sans face starts at 400, so regular sans text is 400 in both themes and only 450 and the mono and display faces draw lighter. Emphasis is 500, never
colour. Sizes are rem so they follow the reader's text size.

Every size and line height derives from one base and one step per subdomain:
the app's base is 14 and the website's is 16, both with a 2px step (owner,
2026-11-26). A role's size is the base plus whole or half steps, and its line height is
the size plus whole or half steps, so a change to the base moves every role
together. App body text tracks −0.005em, labels and headings −0.01em. The app ladder lives in
[`app-type.css`](../frontend/apps/app/src/app-type.css), shared by the app and
the MCP app. The website ladder lives in
[`site-type.css`](../frontend/apps/marketing/src/site-type.css), shared by
marketing and docs: its `@theme` holds the docs values and one
`[data-marketing-surface]` block holds every marketing difference (plus the
phone sizes kept inside drawn product screens), so no other sheet re-points a
website role. A theme alias resolves on `:root`, so that block
declares the line height of every size it re-points, and any alias whose source
it changes. Each ladder file sets its own `--type-base` and `--type-step` in
`:root`; entry stylesheets never do.
A role name means the same job on both ladders: `body` is UI text at 14 on both,
and the website's 16px reading copy is `site-body`. Weights come only from
`--weight-regular` and `--weight-medium`; the app's dark theme re-points those
two. `font-emphasis` and `font-plain` are the only weight utilities. Tailwind's
default weight, leading and tracking scales are switched off.

| App role          | Size / line | Weight              |
| ----------------- | ----------- | ------------------- |
| body, label       | 14 / 21     | 400, label 500      |
| caption, code     | 13 / 17     | 400                 |
| caption-strong    | 13 / 17     | 500                 |
| eyebrow           | 12 / 15     | 500, uppercase      |
| heading           | 16 / 23     | 500                 |
| prose             | 16 / 26     | 400                 |
| title, page title | 21 / 29     | 400, page title 500 |
| figure (metric)   | 21 / 29     | 500, tabular        |
| table head        | 12 / 15     | 500                 |

**The text ladder** (owner, 2026-12-05): four inks, darkest first, and every
screen follows it. `ink` at 500 for values and numbers, a row's main label
and titles (`value`, `label`, `heading`, `figure`); `ink-soft` for plain
body prose outside tables (`body`); `ink-2` for column heads, descriptive
table cells, metric labels, captions, units and qualifiers and metadata
(`table-head`, `description`, `caption`). In a table a row's name and its
values are `ink` (column kinds `identity`, `value`, `number`) and every
descriptive column is exactly the head's `ink-2` (`text`, `date`, `url`);
`ink-soft` colours no cell (owner, 2026-12-05). `faint` only for the absence dash and the `·`
separator (`Absence`, `Joined`). `faint` holds 3:1 rather than 4.5:1:
it marks, it never carries words. Each role is a bundle of size, weight and
ink in `text-role.ts`; components read it, and `Text`, `ClampText`,
`TableCell` and `Pressable` take only a status `tone`, so a screen can name
a role but never an ink or a weight.

A screen names the job through `<Text variant>` in
[`typography.tsx`](../frontend/components/ui/typography.tsx); `Text` and every
primitive's `text` prop read the one role map in
[`text-role.ts`](../frontend/components/ui/text-role.ts), which gives each role
its ink; a primitive's CSS uses the matching `text-<role>`
utility; neither names a size, weight or line height. A `text-<role>`
utility sets size, line height, weight and tracking only; the face and the ink
come from `font-*` and `text-<ink>` beside it. A face that differs by subdomain
is a face role each ladder sets: `font-figure` is sans in the app and mono on
the website. `code` is a utility only in the app; the website keeps its size as
the `--text-code` variable in `site-type.css` for code blocks (13 on docs, 14 on
marketing).

## Spacing, size and shape

- **Spacing and size:** named `--spacing-*` roles in the `@theme` of
  `tokens-roles.css` (`gap-section`, `p-card`, `px-gutter`, `min-h-control-md`,
  `h-row`…; the `Stack` and `Inline` gaps are `tight`, `item`, `group` and
  `loose`, 4 to 16), one name per role, re-pointed per subdomain and breakpoint where
  the value differs. A role that must resolve under a re-pointing ancestor
  (the sidebar width) goes in `@theme inline`. Inside a primitive, steps of
  the 4px scale are allowed; a screen never picks a step. Grid templates are
  `grid-cols-<role>` roles, rendered by `Columns template`. App CSS reads
  `var(--spacing)` multiples and `--rule-width` for border widths.
- **Website spacing and size:**
  [`site-space.css`](../frontend/apps/marketing/src/site-space.css) derives
  `--site-space-<n>` from the website's base (a quarter of it per step), so a
  base change moves spacing with type, the gutter (`--site-gutter`), the gap
  between sections and between stacked splits (`--site-section-gap`) and the
  nav height (`--nav-height`) included. It also names the hairline (`--site-rule`),
  the 44 target, the underline offsets, the shared reading measures
  (`--site-measure-*`), the marketing block radii (`--site-radius-*`, fixed px)
  and the grain. A step or measure only one block uses is a token at the top of
  that block's sheet, not a shared step.
- **Motion, layering and opacity:** `duration-<role>` (fast 120, close 160,
  open 200, press 150, panel 250 for dialogs and drawers, turn 200 for every
  chevron, pop-exit 96 for a menu, tooltip or dialog leaving, slide 300, plus
  reveal, pulse, sweep and the stagger steps), `ease-<role>`, `z-<role>` (base, raised, sticky, float, overlay,
  modal, toast) and `opacity-<role>` (disabled 50, muted 80, dim 70, ghost, hover).
  `cn` knows every role, so a caller can still override one.
- **Controls** (owner, 2026-11-27: "control height 32 for all"): every
  control reads `control-md`, 32 high (buttons, fields, selects, chips, menu
  items, page tabs and the pills sized from them), with 12 side padding; large
  40 (`control-lg`) only on flow pages (sign-in, account and setup); 44 below
  900px or under a coarse pointer. Button heights by placement are under
  Buttons.
  A button's side padding follows its text, the same on every button
  (owner, 2026-11-28, B8). Icons 14 in `ink-2` (Tabler, the `Icon` atom), centred on and no taller than
  the 14px text beside them; empty-state tiles and website wells draw larger.
  Every target is at least 24×24.
- **Radii** stay CiteLadder's, not HeroUI's (AR-1), and are deliberately low
  (owner, 2026-12-05): tag 4 (`rounded-mark`),
  control and menu 6 (`rounded-control`), card 8 (`rounded-card`), overlay 10
  (`rounded-overlay`), tray 10 (`radius-tray`, its body the tray radius minus
  the 5 frame), badge 7, and 4 for a part inside a frame (`rounded-inner`). A
  tray item is the control radius minus the tray inset (`rounded-tray-item`,
  `p-tray-inset`), a menu item the card radius minus the menu inset
  (`rounded-popup-item`, `p-popup-inset`), so both sit concentric;
  `full` only for avatars, dots and switch tracks. On the website and docs
  mark, inner, control, card and overlay are 2, 4, 6, 8 and 12. CSS reads these
  roles, never the `xs`–`lg` scale; marketing blocks add the
  `--site-radius-*` roles above.

## Kept rules

**The line language.** How a thing is drawn is a finding:

- **Solid** is observed: a persisted measurement or a person's decision.
- **Dashed** is drafted by a model and not yet accepted; accepting it turns
  the edge solid.
- **Absent** is one em dash `—` in `faint`; the kind of absence (Not measured,
  Not run yet, Not set, Not connected, Unavailable, Not applicable, Too few,
  None, owned by `availabilityLabels` in `lib/format.ts`) is its tooltip and
  accessible name.
- A real zero is a printed `0` in full ink, never greyed; the one exception is a zero issue count in the Site health pages table, printed in `ink-2` (owner, 2026-11-22).

**The accent means "you, here".** It marks you (your brand's row, series and
the word "You") and here (the current nav item and step, as a 2px mark
with `aria-current` or `aria-selected`), the live rung, and where keyboard
and input focus is (AR-13). Never an action, status, link or decoration. One
exception: a `HeatTable`'s heat scale stays the accent for every brand
(owner, 2026-11-27). Second exception: bar and meter fills that were ink are
the accent, and every progress mark (rung trail, busy rung) is accent dots,
never ink bars (owner, 2026-11-29). The spinner is a spinning ring, and a busy
button shows it with its busy label in place of its content (owner, 2026-12-06). Chart series keep their
palette, since "you" is the accent there.

**Nothing moves on interaction.** Pagination, tabs, filters, sorting, loading
and empty states keep their footprint; a pending button never narrows.

**One loading state per page load.** `FirstFrame` (and `index.html`'s boot
frame) owns what is drawn first: a shell route draws the shell and its
skeleton, a flow route its plain ground. Data on screen stays while it
refreshes.

**Accessibility.** WCAG AA in both themes; meaning never by colour alone; one
`focus` ring, never removed (a gated `aria-disabled` control keeps it; only a
`:disabled` one is unfocusable): a 2px accent ring 2px outside the control,
drawn inward where a frame clips it; it holds 3:1 on every fill; all motion stops under
`prefers-reduced-motion`. A pending button stays focusable (`aria-busy`,
`aria-disabled`) and swallows activation, so focus never drops to the page;
a confirm's Cancel stays live while it runs. Text a tooltip alone carries
(column hints, absence reasons) uses `reach="tap"`: it is the trigger's
description and opens on a tap.

## Standard layouts

Pages are placed into these layouts, never arranged by hand (AR-10).

- **Shell.** Sidebar 240 (owner, 2026-11-28, D15) on `ground` (200 below
  1280), 12 padding, a `rule` hairline on its inner edge: header row as tall
  as the page header (workspace switcher, settings icon) with no hairline
  under it (owner, 2026-12-05), the Dashboard | Agent segmented control (a
  `rule` outline on the tray and on the current segment, no shadow), 32-high nav rows with 16px icons in
  `ink-2` (`ink` on hover; the current row `ink` at 500 on a grey
  `nav-current` fill with no shadow), 12px group labels, foot with
  Integrations (the collapse toggle at its end) and the account (AR-8): an
  accent avatar with the name's initial, then "Name · Workspace" on one line
  and the up-down chevron (owner, 2026-12-05). The
  main column sits flush beside the sidebar (owner, 2026-11-28, #1304): no
  inset, radius or edge, `page` fill, the page's only scroller: the window never scrolls and nothing
  shows below the panel (owner, 2026-11-23). Scrollbars are the browser's thin
  bar, shown on hover. Dragging the sidebar's edge draws no line. Below 900 the column fills the
  window and the header's menu button opens the sidebar in a drawer.
- **Page header**, 52 high (owner, 2026-12-05), on `page` with a `rule` hairline under it across
  the panel, its two ends padded 24 from the panel edges on every page
  whatever the page width (owner, 2026-11-22): the page title as a breadcrumb
  (section › page; a record adds its collection, and its name
  is the h1 above the strips), then secondary actions, at most one primary
  action, Search ⌘K and Ask agent at the right edge. The section is the nav
  group holding the current row, Agent, or Workspace. Below 900 the header
  shows only the page and carries the page's actions in its one overflow
  menu, and the page's h1 stays for screen readers, so one title shows
  (owner, 2026-11-27).
- **Tab strip**, 40 high (44 under a coarse pointer): underline tabs on a `rule` baseline that runs only
  between the page paddings; the current tab is `ink` over a 2px `ink`
  underline (`tab-line`), the rest `ink-2`. The
  tab strip and the toolbar under it stick below the page header with 12 of
  `page` above and below them.
- **Body.** One 16 role (owner, 2026-11-27) is the page side padding, the
  vertical and horizontal gap between sections and cards and the card inset,
  at every width, on every page except the narrow ones, which centre their
  column. 24 below; the title, tab
  strip, toolbar and content sit 12 apart, the same gap as a table's
  toolbar above its table (owner, 2026-11-22): status line,
  then the metric strip, then cards 16 apart (`gap-section`) with no
  rule between them; a section's head is inside its card (AR-24). Links carry no underline at rest,
  only on hover and focus. Narrow pages centre the body in their column (AR-9; 1040:
  Overview, Projects, Issues, Actions, Agent, Settings, Agent context; 720:
  Billing, Pricing, Runs; 800: Action detail, AR-22).
- **Toolbar placement** (owner, 2026-11-27): a control sits with the scope
  it changes. One that scopes the page (period, page-wide filters) is in the
  page toolbar (`FilterBar`), the strip under the tabs on the paper, with no
  rule; it takes no search (`PageFrame` `filters` is `FilterBarProps`).
  Every card, table and graph has one head, `SectionHeader`: row 1 is the
  title, and with no search its controls sit at the right end of that row;
  with a search, row 2 holds the search at the start and the controls
  right-aligned after it. Controls run filters, then All filters, then the
  view, then a status or count, then actions (`HeadControls`; a
  `DataTable` passes `toolbar` and `actions` through it). A measure or
  dimension switch (metric, break down by, rank) is a dropdown
  (`FilterChoice`) whose labels carry no "By"; a switch that narrows rows
  (All/Negative/Positive, Rising/Falling) stays tabs. Filters are their own
  chips while they fit; the bar folds only the overflow into All filters,
  unless the owner pinned a table's filters there (`inFilters`: Prompts,
  Site health Pages, whose view is one of them). Export is `ExportAction`
  (`secondary`) with the scope it exports: `scope="page"` in the page
  header actions, `scope="table"` in the table head. An action shows once,
  never in both the header and a card or notice. A chart draws no legend
  row when its head's filter names the series.
- **Metric strip:** a bleed slot of a card (on the paper it brings its own
  card), cells divided by hairlines. There is no strip standard: a strip with a
  title is a tray, one without is a plain card, and no title is invented for
  one (owner, 2026-11-28, D2). Cells are padded 12 by the card inset, a caption label
  over the value. Run detail has no strip: one plain line under its title holds
  the status pill, "124 requested · 124 completed · 0 failed" and the start
  date and time at the right end, with the progress bar on that line while the
  run is running, and no market tag (owner, 2026-11-28, D3). Never one card per figure;
  no meters, rings or bars inside a cell (AR-3). A table has one meter-column
  kind: an accent bar beside its figure, and a status
  hue only at a quota limit or as a score; Perception › Brand's attributes
  table keeps its negative-vs-positive bar (AR-19).
- **Table:** a `DataTable` is always a `Section` (a card on the paper, flat in
  a surface) whose rows bleed to the card's edges; a table card with a head is a tray
  like any headed card (D1), and there is no inner card.
  Head band 40 on `panel` with a hairline under it; every table and grid head
  reads 12px at 500 in `ink-2` (`table-head`), smaller and lighter than the
  body; a sorted head is `ink` (owner, 2026-12-05).
  A column's `kind` names its cells' role in `data-table-columns.tsx`:
  `identity` (the row's main label) and `number` are `value`, `date` is
  `description`, the rest `body`; a cell never picks its own ink.
  Cells padded 14 inline and 8 block, a hairline between columns and between
  rows, the first and last cell padded to the
  card inset so cell text lines up with the title and actions; rows 44, one
  line each, `state-hover` fill; a second line in a cell (a URL under a page
  title, a caption under a prompt) is `caption` everywhere (owner,
  2026-12-05); numbers right-aligned in tabular figures. The foot (40) of every
  paged table holds the range, the total, the arrows and Rows per page; only a
  table whose API cannot count (cursor paging) omits the total (owner,
  2026-11-28, D8). A table is as tall as its rows: it draws its loading, empty
  and error states in its own frame and never pads with empty rows or space;
  space that fills the viewport goes after the last card of a page, never
  inside a table card (owner, 2026-11-28, B9). The first column takes the
  spare width, the others hug their content (AR-4).
- **Settings layout** (Settings, Agent context, Billing, Pricing): the
  route's column holds a stack of group cards 16 apart. Settings and Agent context list their sections in a sticky 192 rail (`section-rail`, the Prompt builder's step rail too)
  of sidebar rows on the column's left (`TabRail`), never a tab strip; the
  current section sits 24 beside it, at most 720 wide (Business map takes
  the rest of the column), so the header and rail never move (AR-9). A
  section stacks its groups the same way. A
  group (`SettingsGroup`) is a `Section` card: its header (label role, a
  status 8 after it, an optional description as muted text after it on the
  same line, the group's one action right-aligned on that line), then its body 16
  below. The body is a bleed list (`SettingRows`) of setting rows with a
  hairline between them; or, for a list of things
  (members, keys, connections, invoices, offerings), a `DataTable`. Notices
  about a group sit between its head and its body. A row (`SettingRow`) is
  compact (#1303): padded 8 by 16, at least 48 high, a label with an optional
  caption help line under it at the left; at the right its value in `ink-2`,
  its control (switch, select, field) or its row actions, edit and delete as
  icon buttons (`RowAction`). A field (`SettingField`) takes the same split,
  label left and control right (`inline`, `wide` or `fill`); only a long
  text field stacks under its label across the row. Immediate controls save on change; a form that needs Save puts one
  primary Save in the frame's foot, right-aligned, disabled until something
  changed, and the foot becomes a sticky strip when the page scrolls (owner,
  2026-11-28, D7). A card whose only content is one text input (Agent
  instructions) draws that input with no padding around it (owner, 2026-11-28,
  B6 as amended by D7). A remove control follows its job (owner, 2026-11-28,
  D5): a trash icon on a table or list row, a "…" menu on a row with three or
  more actions, × on a chip or token, and a danger button for a section-level
  act (Cancel subscription, Disconnect, Sign out everywhere); retiring a fact
  keeps the archive icon. Section-level destructive acts sit in the page's
  last group, never primary. A destructive or bulk step either asks first
  through `ConfirmDialog` or applies at once and offers Undo on its toast.
  `ConfirmDialog` is the one confirm (owner, 2026-11-28, D6): a warning icon,
  no close ×, the request a `question` ending with "?", a solid red confirm
  that names the act and a plain Cancel with no icon; no screen builds its own.
  A plan downgrade is a normal dialog with one primary. Plan
  cards are the layout's only row of cards (`CardGroup` heading over a
  `CardRow` of equal `Section`s, one per line below 640), prices in tabular
  figures, the current plan a `Section accent` (a 2px accent rule along its
  top) with the words "Current plan". A model's suggestion keeps the dashed
  draft edge.

## Composition

One closed set of primitives in
[`section.tsx`](../frontend/components/ui/section.tsx) and
[`section.css`](../frontend/components/ui/section.css), modelled on HeroUI's
Card (owner, 2026-11-26: the same bug should show on every page, so no screen
draws its own geometry). Every visible thing in the app's main column, drawers
and dialogs is one of them; [`section.test.tsx`](../frontend/components/ui/section.test.tsx)
holds the depth rules.

- **Pages pass content, never geometry.** A primitive exposes typed props
  (`Stack`/`Inline` `gap`, `align`, `justify`, `wrap`; `Stack` `pad`;
  `Columns template`; `Text` `wrap`, `box`, `align` and `tone`; `tone` on `Icon` and
  the link components). Template chrome (page width, heading row, tab and
  filter bands, thread and setup frames) lives in
  [`page-chrome.tsx`](../frontend/components/ui/page-chrome.tsx) and
  [`flow-frame.tsx`](../frontend/components/ui/flow-frame.tsx), which boot
  screens import, and in `flow-chrome.tsx` and `record-chrome.tsx`, which
  only lazy routes import: a module a boot file imports ships whole in the
  eager bundle. Templates compose them and hold layout classes only (the
  `plain-element` layout set). `Stack`,
  `Inline`, the `Section` family, `Button` and its icon and action forms,
  `Pressable`, `TextLink`, `ClampText`, `Icon`, `Input`, `SearchField`,
  `Select`, `Field`, `Checkbox` and `Switch` take typed props only, with no `className`: a placement a screen
  needs (fill, fit, start, a fixed width) is a named `box` or `width` value
  on the primitive. Restyling any other primitive through `className` is a
  lint finding.
  No page adds padding, margin, border, fill, radius or shadow around one; no
  globals rule depends on what contains what. A primitive that needs its
  depth reads `SurfaceContext` (`useOnPage()`), never a CSS ancestor. A
  surface sets the control face tokens on itself (Buttons below); controls
  only read them.
- **Depth.** `Section`, `PanelFrame`, `Drawer`, `Dialog` and `DraftSheet`
  provide `surface`. On the paper a `Section` is a card (`panel`, card radius,
  an `edge-card` hairline and no shadow, padded `panel-inset` 16); inside a
  surface it is flat (no fill, padding, radius or edge) and its title takes the
  label role. A card with a head is a tray; a headless card is plain (owner,
  2026-11-28, D1): the tray is a 5 `tray` frame along the sides and foot,
  radius 14, its head on the `tray` fill with the title in the label role,
  and the `panel` body below it with the inner radius. A
  card can never draw inside a card.
- **Slots.** A card's description is muted trailing text on its title row,
  never a second row: when the row lacks room it is not shown, and one that
  only explains the card is deleted (owner, 2026-11-27). A count is a muted
  number after the title ("Members 5") (owner, 2026-11-28, D14). When a tab
  already names the view, the card under it repeats no title; a card's scope
  (a date range) sits at the right of its head, not in its body (owner,
  2026-11-28, B1 and B2).
  `Section` > `SectionHeader` (title, description, `search`, `actions`) >
  `SectionContent` (at the inset;
  `fill` takes the card's spare height) > `SectionBleed` > `SectionFooter`,
  16 apart. The header lives inside the card (AR-24) and is the only head
  (see Toolbar placement).
- **Bleed.** `SectionBleed` is the one full-width slot: tables, `FigureStrip`,
  `SettingRows`, `LedgerList` and other row lists run edge to edge and pad
  `panel-inset` on their own edges, so row text lines up with the title.
  A bleed that is the card's first or last slot meets that edge, and one right
  under a tray head meets the head; otherwise it draws one hairline on top, the
  only rule a card draws. It must be a direct
  child of the section (tab wrappers in a surface pass through). No screen
  uses a negative margin; inside `components/ui` only `SectionBleed`, the
  header actions' alignment and joined controls (split button, overlapping
  engine marks) do. On the paper a bleed, strip, table or `StateBlock`
  with no section around it wraps itself in one.
- **Page body.** A `SectionStack` of page-level `Section`s, `AppGrid`s of them
  and self-wrapping primitives, `gap-section` apart; only headings, the
  page toolbar and a `Notice` sit on the paper (AR-22). Cards in an
  `AppGrid` row align to their tops and keep their own height, so short
  cards pair with short ones and a tall card takes the row; a lone last card
  in a pair takes the whole row (owner, 2026-11-27).
- **Overlays.** A drawer or dialog body is a surface at `spacing-modal` (24):
  its sections are flat and 24 apart, tables bleed to its edges. Fields
  inside group in one `Stack gap="workspace"`; nothing else wraps the body.
  Overlay styling keys on `data-overlay`, never `[role=dialog]`.
- **Never:** a card inside a card, a hand-written card face (`wellClasses` is
  only for quoted or raw material), a table, strip or list inside
  `SectionContent`, a `FilterBar` or tabs in header `actions`, a negative
  margin on a screen.

## Components

- **Tables.** Geometry as in Standard layouts. A page declares each
  column's kind and width role, never a pixel width; `DataTable` turns them
  into position rules scoped to its own frame: `flex` columns share the spare
  width and cut their text, every other role hugs its content above a small
  floor, so no gap opens between columns. When the floors do not fit, `low`
  columns hide, the last first; below that the table scrolls with the first
  column pinned. Every row is one line; secondary text follows the primary
  inline (`TableCellLines`). Identity text is 400 like every cell (owner,
  2026-11-27). Below 768px no column is sticky and only the identity
  column's text wraps, a host name at its dots (`table-phone.css`). The foot band sits inside the frame.
- **Metric strip** (`FigureStrip`). One row (AR-3): cells share it equally and
  never wrap; below 160px a cell's label takes two lines, and below 128px the
  strip scrolls sideways. Each cell draws its
  divider on its start edge and the frame clips the outer one. A cell's value
  and its change share one line at the cell's foot, and the change truncates
  first. The Search Console tiles stay 2×2 with their values at the tile foot
  (owner, 2026-11-27). The geometry
  census fails a strip whose cells sit at different tops. A score is a printed
  figure.
- **URLs** (`UrlText`, `UrlCutParts`). A URL is cut in the middle (AR-23): the
  last path segment stays whole when short, otherwise the last 28 characters
  stay, and the full URL shows in the tooltip.
- **Containers.** See [Composition](#composition): the card is `Section`, and
  nothing else draws a card in the app.
- **Lists and rows.** A list row matches a table row: 44 high, Actions tree
  rows, Site health issue rows and action URL lists included (owner,
  2026-11-28, D12), hairlines between rows, `state-hover` when it opens
  something.
- **Overlays** (dialogs, drawers, command palette). `panel` with no edge,
  radius 14 and the sheet shadow; header and body padded 24; a dialog's
  footer, like a drawer's, is padded 12 by 24 under a hairline (owner,
  2026-11-28, D10).
- **States.** Loading draws the final geometry (a table its head over block
  rows, a strip its cells). Empty and error sit quietly inside the frame of
  the content they replace; an empty state directly on the paper, an empty
  table included, is drawn as a card. A notice is a line of text with no frame
  (owner, 2026-11-21): the tone's 6px dot and the tone's word for screen
  readers, never a fill.
- **Charts.** A chart on the paper is a `panel` card, a one-period list
  included. Your series is the accent, drawn last; a missing period is a
  gap, never a zero. Series colours come from one map by identity
  (`SERIES_STROKE`, `SERIES_FILL`); position-coloured charts map onto it.
  Stroke weights and area opacities come from `SERIES_WEIGHT` and
  `SERIES_FILL_OPACITY` in [`chart.tsx`](../frontend/components/ui/chart.tsx);
  ticks and captions read `CHART_TICK_TEXT` through `ChartText`. A date
  tick reads "Sep 5", and every timestamp on screen uses one format (owner, 2026-11-28, D14).
- **Buttons** ([`button.tsx`](../frontend/components/ui/button.tsx)). A
  button's variant follows its action (owner, 2026-11-29, AR-40):

  | Action                                                                                                    | Variant          | At rest           | Hover          |
  | --------------------------------------------------------------------------------------------------------- | ---------------- | ----------------- | -------------- |
  | The one main action of a view (Save, Create, Run, Confirm)                                                | `primary`        | accent fill       | darker accent  |
  | Other weighted actions (Export, Add, Retry, a row's Apply)                                                | `secondary`      | neutral fill      | darker fill    |
  | Repeated or low emphasis (row actions, icon tools, overflow, Show more, Close, Clear, Cancel, Skip, Back) | `quiet`          | no fill           | neutral fill   |
  | A delete among other options (row delete, Remove, Archive, Disconnect)                                    | `danger`         | red text, no fill | light red wash |
  | The final delete confirm                                                                                  | `danger-confirm` | red fill          | darker red     |

  Text that navigates is a link, not a button: a `TextLink` (`box="go"`:
  underline and a neutral fill on hover) on the right of the card or section header, like a widget's "View all". The one next step of an empty or error
  state stays a button. Tabs and segments keep their own look. Height follows placement:

  | Placement                                                                                                                    | Height                        |
  | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
  | Every standalone button, page tabs included                                                                                  | `control-md` 32               |
  | An icon inside another control (dialog or drawer close, chip or tag remove, chip accept, field end, date trigger, info hint) | `target` 24 (`shape="close"`) |
  | Flow pages (sign-in, account, setup)                                                                                         | `control-lg` 40               |
  | Below 900px or a coarse pointer                                                                                              | 44                            |

  Shared components build their action buttons from `Button` or
  `IconButton`; a raw `<button>` is left only for widget roles (option,
  switch, radio, sort header, tooltip trigger). 14px icons in `ink-2` on a
  secondary. The secondary face: the
  `control` fill with an `edge-control` hairline and no shadow, `field-hover`
  on hover, press or open. A link styled as a button (`Button asChild`)
  matches. A select trigger or filter chip takes the same fill and edge with
  `ink-soft` text at 500, `ink` on hover or open. Quiet:
  transparent, `ink`, `state-hover` fill. Primary: a `primary-from` to `primary-to`
  gradient (flat `primary-to` on hover), `on-primary` text on every primary
  (owner, 2026-11-28, B4), at most one per view. Danger: `negative` text,
  `negative-wash` on hover; `danger-confirm` filled `negative`,
  `negative-hover` on hover. One disabled look for every variant. The
  website keeps its layered `.face`.

- **Inputs** ([`input.tsx`](../frontend/components/ui/input.tsx)). 32, the
  `field` fill with an `edge-field` hairline (the field shadow) on the paper
  and in every surface, kept while focused or open; focused,
  an accent edge inside the focus ring; a text area and the Agent composer
  focus with a 1px accent edge and a faint glow, not the thick frame (owner,
  2026-11-28, D13); invalid, a negative edge that stays
  when focused. Disabled controls draw at 50%. 14px leading icon. Checkbox and radio
  are `panel` with a `control-edge` edge and a `primary` fill when on; the switch is a `primary`
  track when on, as is a picked calendar day. Prompt builder steps and
  onboarding share one step mark: done is the `primary` tick, current the
  `ink` ring (owner, 2026-11-28, D11). Several short values ([`ValuesInput`](../frontend/components/ui/chip-input.tsx))
  are 24-high tokens on `state-selected`, a suggestion dashed with one accept
  tick per field, then the add field; Enter (and a comma in a grid cell) adds,
  Tab leaves. A grid cell drops the edge until focused. A share of a whole
  ([`SplitBar`](../frontend/components/ui/split-bar.tsx)) is a bar of light tints
  of the cool series hues, parted by `panel` gaps as tall as the bar that
  are its sliders, 5% steps, a dot legend in the full hues under it.
- **Selects and menus.** A select or filter trigger is a secondary button's
  face (`TRIGGER_BOX`); a typed combobox is an input. Menus, listboxes and
  tooltips are `raised` with the pop shadow, radius 8, rows one control high on
  `state-hover`; a select's list is at least its trigger's width.
- **Tabs and segmented control** ([`tabs.tsx`](../frontend/components/ui/tabs.tsx)).
  Page tabs are underline tabs padded 16 at 500, the current one `ink` over
  a 2px `ink` line, the rest `ink-2`. A card's tabs are pills (#1300): a
  grey tray as the slot under its header, never above the card or in its
  actions, its segments `control-sm`, the current one a `panel` pill with a
  hairline edge. Segmented control (and the sidebar's Dashboard | Agent, which
  takes the same look, owner 2026-11-28): a `well` tray with a hairline edge,
  36 high, padded 4 around 28-high `control-sm` segments (52 around 44 under
  a coarse pointer), the selected one a `panel` pill with a hairline edge.
- **Tags and status.** Tag: 20 high, radius 5, `state-selected` fill, no edge, caption at 500 in `ink`; a
  draft is dashed; Kbd and composer chips share the face. A toned `Badge` is
  24 high, radius 7, its tone at 12% as the fill and 16% as a hairline edge.
  Status is the tinted pill and the only status look (owner, 2026-11-28, D4):
  `StatusMark`, 20 high, radius full, on its tone's wash, the tone's glyph
  then a caption word at 500 in `ink`; a live state draws the spinner and
  priority its bars. Every status takes its colour from the one `StatusTone`
  vocabulary; a work row's progress glyph is `ProgressGlyph` in those tones.
- **Navigation.** The sidebar sits on two columns derived from its padding P
  (12), icon i (16), gap g (8) and row h (32) in `tokens-modes.css` (owner,
  2026-12-02): every icon, brand mark, avatar and the rail centre at
  P + h/2 (28) from the left, the header and foot icon buttons at the same
  inset from the right, and every label starts at P + (h + i)/2 + g (44). Rows
  pad (h - i)/2, a mark or avatar sits centred in an icon-wide slot, group labels
  start at the icon's left edge, and the rail is 2P + h wide; the
  `sidebar.icon-center` and `sidebar.text-start` census roles hold it. Rows are
  radius 8, `ink-2` at rest and `ink` with `state-hover` on hover; a group label folds its rows and a
  folded group still shows the current row. Collapsed (⌘\ or the toggle,
  remembered per browser) the sidebar is that rail of 40 buttons, one per
  group, each opening a flyout; the toggle stays in the foot, straight above
  the account.
