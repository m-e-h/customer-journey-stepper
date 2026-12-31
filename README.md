# Customer Journey Stepper

A full-width Gutenberg section for walking visitors through a 3 to 6 stage journey, pairing each stage's copy with an image. Visitors can click or move through stages with the keyboard, or let an optional autoplay timer advance for them.

Built on native WordPress Block API v3, dynamic PHP rendering, and the WordPress Interactivity API, with no ACF, page builders, jQuery, or third-party front-end libraries.

## Try the demo

### Live front-end site

[https://meh.codes/customer-journey-stepper/](https://meh.codes/customer-journey-stepper/)

A hosted WordPress page behind FastCGI page caching with both style variations (Light with 4-second autoplay, and Dark in manual mode). Use this URL for real front-end checks that WordPress Playground can't measure accurately: Lighthouse, PageSpeed Insights, WebPageTest, no-JS rendering, caching headers, responsive `srcset` and lazy loading, and conditional asset loading (compare against [https://meh.codes/](https://meh.codes/), where zero stepper CSS or JS loads).

### Live editor in WordPress Playground

[Open the interactive WordPress Playground demo](https://playground.wordpress.net/?blueprint-url=https://martyhelmick.com/customer-journey-stepper/customer-journey-stepper-playground.zip) (no local setup needed).

That link boots a fresh WordPress Playground session logged in as admin, installs the built plugin from GitHub Pages, imports four demo WebPs with alt text, and opens `/journey-stepper-demo/` with two steppers: a dark manual one on top, and a light one below that advances every 4.5 seconds. Click **Edit Page** in the admin bar to edit the same blocks in Gutenberg.

### Run locally with Playground CLI

From the plugin directory, use Node.js 22.22.2+ (22.x), 24.15+ (24.x), or 26+ with npm (tested on Node.js 26.15.1):

```sh
npm ci
npm run demo:bundle
npx @wp-playground/cli@3.1.73 server --blueprint=./customer-journey-stepper-playground.zip
```

Open `/journey-stepper-demo/` at the local address Playground prints. Start a fresh session each time you re-import.

## Installation

Requires WordPress 6.8+ and PHP 7.4+.

- **Plugin ZIP:** Run `npm run plugin-zip` to build `customer-journey-stepper.zip` (manifest, both blocks, starter pattern, demo assets, license, and this README), then upload it under **Plugins → Add Plugin → Upload Plugin** and activate it. The Playground archive is separate and only wraps the demo environment.
- **Local development:** Clone into `wp-content/plugins/customer-journey-stepper`, run `npm ci && npm run build`, and activate it. Use `npm run start` to watch and rebuild while editing. Compiled files in `build/` aren't committed, and Composer is only needed for PHPCS and PHPUnit.

## Editing a journey

1. Insert **Customer Journey Stepper** (starts full width with four starter stages via an inserter block variation, while existing alignment choices stay put) or pick the **Customer Journey Stepper (4 Stages)** unsynced starter pattern.
2. Edit the heading and intro inline on the canvas. Use the block toolbar to set the section heading level (`H2` to `H4`, with stages automatically stepping one level down) and align the header left, center, or right.
3. Click any stage's numbered preview button, or select a stage by name in List View, to inspect and edit its label and description inline. Drag an image into the preview frame or use **Upload** / **Media Library**. A 4:3 image fills the frame edge to edge; other aspect ratios scale to fit without cropping.
4. Click the image or its stage to use **Replace image** (and **Replace image → Reset** to clear it) in the toolbar. Keep the Media Library alt text, type an override, or mark the image decorative from either the **Alt text** toolbar popover or the **Stage image** sidebar panel. Swapping attachments clears the old override and decorative toggle so stale text doesn't carry over.
5. Add, duplicate, or remove stages via **Add stage** below the list or the **Stages** toolbar menu, and reorder with mover arrows or List View drag-and-drop. The block's controls stop at 3 and 6 stages. If a native action pushes a stepper outside that range, you can still save a draft; use **Add stage** to fill a gap, or select an extra stage and choose **Stages → Remove stage**. Inline warnings for missing labels, descriptions, images, or alt text are advisory.
6. On the parent block, switch between **Dark** and **Light** styles and toggle autoplay on or off. The interval defaults to 5 seconds and adjusts in 0.5-second steps from 2 to 15 seconds. Autoplay never runs inside the editor.

## Key design decisions

### Block architecture, patterns, and FSE

I split the block into a `meh/journey-stepper` parent that only accepts `meh/journey-stage` children. Storing stages as inner blocks instead of a JSON array attribute on one block lets Gutenberg handle stage identity, inline `RichText`, List View naming (`__experimentalLabel`), and reordering directly without a custom sidebar repeater.

Setting `templateLock: 'insert'` broke List View drag-and-drop, so I left the inner blocks unlocked and enforced the 3 to 6 stage rule in three places: the toolbar/canvas controls stop at 3 and 6; a document-level editor plugin (`src/journey-stepper/validation.js`) checks Visual and Code editors so drafts and autosaves can keep unfinished work while pre-publish confirmation and live updates stay locked until every stepper is valid; and `rest_pre_insert_{$post_type}` enforces the same count on the server for publication, scheduling, private posts, and live updates (including status-only draft transitions and steppers nested inside groups) across posts, pages, synced patterns (`wp_block`), FSE templates (`wp_template`), and template parts (`wp_template_part`). Each stepper counts only its direct `meh/journey-stage` children, matching the renderer.

Parent pattern and template locks take precedence. In `contentOnly` mode, text and image attributes (`role: "content"`) and the **Alt text** toolbar popover stay editable while structural controls, header alignment, and autoplay settings stay hidden. Both blocks share active preview state through React context, each stepper mounts its own Gutenberg `Slot` for the active stage's media picker, and the active index derives synchronously from block selection so preview switches don't bounce in the editor or change which stage starts active on the front end.

The parent `save()` outputs only `<InnerBlocks.Content />`, and the child `save()` returns `null`. `src/journey-stepper/render.php` builds the front-end markup on the server: sanitizing inline copy with `wp_kses`, clamping heading levels and intervals, allowlisting header alignment, escaping attributes, capping output at six stages without deleting extra editor blocks, and scoping deterministic IDs per instance with `wp_unique_id()`. Empty steppers render nothing. Images store attachment IDs and resolve through `wp_get_attachment_image()`, keeping environment URLs out of post content while outputting core's responsive `srcset` and a layout-aware `sizes` attribute. The HTML uses no cookies, random IDs, front-end nonces, or follow-up copy requests, so it sits cleanly behind an edge cache.

In `block.json`, `style` registers `style-index.css` and `viewScriptModule` registers `view.js` with `@wordpress/interactivity` as its only dependency. On block themes, WordPress only loads those assets on pages that render the block.

### Interaction and accessibility

I went with a single-open disclosure pattern (WAI-ARIA accordion) instead of an ARIA `tablist`, an ordered list, or radio buttons:

- An ARIA `tablist` separates tab buttons from `tabpanel` elements. With per-stage descriptions and a responsive layout where mobile places each image under its own copy, a tablist either breaks DOM reading order or forces duplicate mobile markup.
- Wrapping each `<button>` in a heading (`<h3>` to `<h5>`) gives screen-reader users a normal heading outline and degrades to readable headings, copy, and images with no JavaScript. Putting stages and media inside `<ol>` / `<li>` would need `display: contents` so the desktop media panel can span grid rows, and `display: contents` still strips list semantics in Safari/VoiceOver.
- Radio inputs carry form semantics ("pick a value") and can't safely wrap links inside descriptions.

Each `<button>` keeps a static accessible name (just the stage label), stays in the Tab order, points `aria-controls` at its description and `role="region"` media panel (`aria-labelledby` the label span), and stretches its click target across the `.meh-stepper__stage` row via `::after` while leaving open descriptions selectable and links clickable.

Keyboard navigation follows the WAI-ARIA accordion manual-activation pattern: arrow keys move focus between stages and wrap (flipping `ArrowLeft` and `ArrowRight` in RTL), **Home** and **End** jump to the ends, and **Enter** or **Space** expands the focused stage. Active stages set `aria-current="step"` and point `aria-describedby` at their description so screen readers announce the copy on focus and activation. Collapsed stages point `aria-describedby` at a `hidden` status span ("Completed step." or "Upcoming step.") and mark collapsed descriptions `inert` so `Shift+Tab` never lands on hidden links. Keeping button names static and separating focus from activation fixed the duplicate heading announcements that happened in Orca on Firefox and Chromium when status text mutated inside the button.

Completed stages show checkmarks, the active stage gets a filled badge and expanded copy, and upcoming stages show outlined numbers. Below `52rem`, stages stack as a vertical accordion so every stage label stays visible (avoiding hidden-label issues on phones and at 200% zoom) and the active image sits directly below its description, matching the narrow editor layout.

On wide layouts (`>= 52rem`), autoplay fills the active stage's vertical connector over the interval while completed connectors stay filled, and the last stage holds a full interval before wrapping to stage 01. Hovering the stepper grid (not the outer full-width margins), focusing inside the block, switching tabs, or scrolling the grid out of view pauses playback in place and holds the progress bar; once clear, it resumes from the remaining time. Autoplay stays off below `52rem` so expanding rows don't shift the page under someone reading, never steals focus or fires live-region announcements, stops permanently for that instance once the visitor selects a stage, and turns off along with all transitions when `prefers-reduced-motion: reduce` is active.

Every stage renders in document order in the initial HTML for no-JS visitors and SEO. A short inline script before the grid sets `data-meh-pending` before first paint so neither desktop nor streaming mobile layouts flash un-styled stages, and a small post-grid script measures description heights while `view.js` downloads. If the module stalls or fails, the marker clears (500 ms after `load`, with a 10 s ceiling) and every stage becomes readable; a late module leaves that fallback alone.

### Styling, theme.json, and zero-CLS layout

Spacing (`--wp--preset--spacing--*`), wide width (`--wp--style--global--wide-size`), and intro font size (`--wp--preset--font-size--large` at `1.5` line height) come from `theme.json` presets. Block supports cover alignment (`wide`, `full`), anchor, color, padding, top/bottom margin, font size, and line height. Default Dark and Light background and text rules sit in zero-specificity `:where()` selectors so `theme.json` Global Styles override cleanly. The section heading inherits the theme's heading styles, while stage labels and descriptions follow block typography controls.

Default Dark and Light styles ship with verified WCAG 2.2 AA color pairs so a low-contrast theme accent (like Twenty Twenty-Five's pale yellow `accent-1`) won't break contrast. A block theme can override either palette in `theme.json` by setting `settings.custom.journey.dark.accent` and `accentContrast` together (or the `light` pair), plus optional `bg`, `fg`, and `surface` tokens. Upcoming badges use transparent backgrounds, and custom Block Support background or text picks adapt internal borders, surfaces, connectors, and active badges via `currentcolor` and `color-mix()`.

Layout switches from stacked accordion to two columns with a container query (`@container meh-stepper (width >= 52rem)`), so the block adapts to its container inside patterns or columns rather than the browser viewport.

On wide layouts, animating `grid-template-rows` would trigger layout on every transition and cause autoplay CLS. Instead, descriptions sit out of flow, upcoming stages slide via `transform: translateY()`, connectors scale in lockstep via `transform: scaleY()`, and a trailing grid track reserves space for the tallest description alongside a fixed `4 / 3` media panel so the grid and image frame stay stationary. The post-grid inline script measures descriptions once before hydration (re-checking if fonts finish loading before `view.js` is ready), and `view.js` takes over with batched reads before writes, `ResizeObserver`, and `document.fonts.ready`. Inactive media panels stay `display: none` so native `loading="lazy"` defers their images until needed, and desktop swaps fade in with `opacity` where `@starting-style` is supported.

## Trade-offs

- **Dynamic PHP rendering vs. static saved HTML:** Keeping front-end markup in `render.php` prevents save-validation breakages when the layout evolves, but a headless front end would need either the rendered HTML or its own renderer.
- **Attachment IDs vs. stored URLs:** Storing `mediaId` avoids baking environment domains into post content and enables responsive `srcset`/`sizes`, but copying serialized block markup between sites in a multisite network still needs matching local attachments.
- **JS measurement vs. CSS `grid-template-rows` transitions:** Measuring description and stage heights adds JS over a pure CSS transition, and a viewport resize during a slow download leaves the initial measurements stale until `view.js` loads. Worth it to keep every transition on `transform` and `opacity` with zero CLS across load, font swaps, and autoplay.
- **Inline bootstrap scripts vs. strict CSP:** The pre-grid pending script and post-grid measurement script prevent a flash of open stages and hydration CLS, though sites with a strict Content Security Policy need to supply a nonce via WordPress's `wp_inline_script_attributes` filter or refresh their script hashes when either snippet changes. If CSP blocks them, all stages stay visible safely.
- **Interactivity API vs. vanilla JS:** The block's own ES module is 2,197 B gzipped and uses core's SSR/hydration model, though on a page that doesn't already use another interactive core block (like Navigation), WordPress also loads the shared 17,345 B gzipped Interactivity API runtime.
- **Unlocked inner blocks:** Leaving inner blocks unlocked keeps List View drag-and-drop working, at the cost of allowing native paste or duplicate actions to temporarily step outside 3 to 6 stages until editor/REST validation catches them on publish or live update.
- **Manual activation and narrow-screen autoplay off:** Requiring Enter or Space after arrowing adds a keypress for sighted keyboard users, and disabling autoplay below `52rem` means mobile visitors don't get automatic cycling. Both protect screen-reader clarity and prevent layout jumps while reading.
- **Custom color swatches:** `currentcolor` and `color-mix()` keep custom Block Support colors readable across typical palettes, though unusual custom background/text combinations still need a quick contrast spot-check.

## Performance and verification

### Page weight

The current compiled assets (`gzip -n -c`) are **5,520 B** raw (**2,197 B** gzipped) for `build/journey-stepper/view.js` and **14,220 B** raw (**2,777 B** gzipped) for `build/journey-stepper/style-index.css`, totaling **19,740 B** raw (**4,974 B** gzipped). WordPress inlined the stylesheet on the local Ipsum demo.

To measure full page impact, I compared an empty control page (same title and template) against the two-stepper demo in fresh browser contexts on WordPress 7.2 with Ipsum 1.0, where both journeys reuse the same four WebP attachments. The table below records that earlier baseline before the final hydration and screen-reader commits (which added +309 B raw / +85 B gzipped to `view.js` and +1,771 B raw / +43 B gzipped to `style-index.css`):

| Item | Raw | Gzip or encoded image |
| --- | ---: | ---: |
| `build/journey-stepper/view.js` (baseline) | 5,211 B | 2,112 B |
| `build/journey-stepper/style-index.css` (baseline) | 12,449 B | 2,734 B |
| Both plugin assets (baseline) | 17,660 B | 4,846 B |
| WordPress Interactivity API runtime (shared) | 46,447 B | 17,345 B |
| Additional HTML, **including inline CSS** | 36,504 B | 4,947 B |
| First WebP (`768×576`, 1280px and 390px at DPR 1) | 15,564 B | 15,564 B |

That baseline added **57,279 B** raw and **22,623 B** gzipped on initial load at both 1280px and 390px (HTML diff, one view module, and one WebP, since the CSS is inlined in the HTML). Ipsum's navigation block already loads the Interactivity API runtime on both pages; on a page that doesn't otherwise use it, allow another 17,345 B gzipped.

Resource Timing showed two extra non-blocking requests on initial load, and the control page loaded zero stepper CSS or JS. The active stage image loads eagerly while inactive stages use `loading="lazy"`. Matching `sizes` to the 7/12 desktop panel lets desktop pick the `768×576` WebP instead of the full `800×600` file. I leave `fetchpriority` unset at render time so WordPress core's `wp_filter_content_tags()` promotes a stepper leading the page automatically without fighting a hero image when placed further down.

### Lighthouse, CLS, and playback

Lighthouse 13.9.1 cold runs on the live demo at [meh.codes/customer-journey-stepper/](https://meh.codes/customer-journey-stepper/) (two consecutive runs per preset, both identical; SEO omitted since the demo page is `noindex`) alongside a local Studio control vs. demo check on WordPress 7.2 with Ipsum 1.0:

| Page | Performance | Accessibility | Best Practices | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live demo, mobile | 100 | 100 | 100 | 1.1 s | 0 | 0 ms |
| Live demo, desktop | 100 | 100 | 100 | 0.3 s | 0 | 0 ms |
| Local Studio control, mobile | 89 | 100 | 100 | 3.8 s | 0 | 0 ms |
| Local Studio demo, mobile | 87 | 100 | 100 | 4.1 s | 0 | 0 ms |
| Local Studio control, desktop | 100 | 95 | 100 | 0.7 s | 0.00014 | 0 ms |
| Local Studio demo, desktop | 100 | 96 | 100 | 0.4 s | 0.00014 | 0 ms |

On the live demo, the active stage WebP (`stage-01-capture-768x576.webp`) is the LCP element on both mobile and desktop with WordPress core adding `fetchpriority="high"` automatically, `0` CLS, and `0 ms` TBT. On the local Studio site, the `0.00014` desktop CLS and `95`/`96` desktop accessibility scores come from Ipsum's header navigation (the same `list` audit fails on the empty control page, and desktop LCP hits different elements on the empty and demo pages, so those aren't a head-to-head speed claim). The plugin adds zero render-blocking requests and `0 ms` TBT across every preset.

Playwright tests lock in the CLS and playback behavior directly. One suite delays `view.js` at 900, 960, 1024, and 1280px (including 5, 6, and 10 lines of copy in active and inactive stages) and checks grid height, button positions, following section position, and zero layout-shift entries. Another delays theme webfonts at 390, 1024, and 1350px and checks for under 1px of panel movement (down from 30 to 38px before the copy-sizing fix).

Before the transform-only layout work, unprompted playback shifted controls by 396px at 390px (largest shift entry: 0.334) and 97px at 1280px. At 1280px, Playwright now watches two full autoplay cycles and verifies compact inactive stages, stationary grid and media frames, and zero layout-shift entries. At 390px, it verifies every stage label stays visible, the active image sits between its description and the next stage, and autoplay stays off below `52rem` (resuming and stopping cleanly across resizes).

### Accessibility checks

- axe-core 4.14.1 scoped to both steppers reported zero WCAG 2.2 A/AA violations at 320, 390, 640, and 1280px. Contrast checks cover both variations under Ipsum, Twenty Twenty-Four 1.7, and Twenty Twenty-Five 1.6 palettes, plus custom `.has-background` and `.has-text-color` overrides.
- At 200% zoom on a 1280px window (640px CSS viewport), every stage expands cleanly with no horizontal scroll and the active image sits below its description. Chromium forced-colors emulation keeps the 3px focus ring, completion checkmark, and distinct active badge.
- Tested live with **Orca 51.2** (AT-SPI2 2.62.2) on Linux across Chromium and Firefox. That pass caught repeated heading announcements from mutating button text and skipped stage descriptions in Focus mode, which led to static button labels, `aria-current="step"`, `aria-describedby` wiring, and manual-activation arrow keys. Also verified landmarks, media region naming, decorative image skipping (`alt=""`), `inert` link skipping, silent autoplay / focus pause, and Gutenberg editor control labels.
- Still open for manual verification: repeat the screen-reader pass with **NVDA** and **VoiceOver** (Tab, arrows, Home, End, Enter, Space) and check 200% zoom and high contrast on a real Windows machine.

### Running the checks

```sh
npm ci
npm run build
npm run lint:js
npm run lint:css
composer install
composer phpcs
composer test
npx playwright install chromium
WP_BASE_URL=http://localhost:8882 npm run test:e2e
```

PHPUnit uses `WP_TESTS_DIR` when set, falls back to an enclosing WordPress install (like Studio), and uses lightweight stubs when run standalone.

Playwright targets `/journey-stepper-demo/` by default (override with `STEPPER_DEMO_PATH`) and picks up `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, system `/usr/bin/chromium`, or Playwright's bundled browser. To include the editor tests, point `WP_STORAGE_STATE` at a private storage-state file from a logged-in editor on the same disposable site, kept outside the repo and web root. The editor tests expect an English UI, the iframe canvas, at least two Media Library images, and permission to create and delete temporary drafts and test private publication.

## Handling breaking changes (block deprecations)

Because front-end HTML lives in `render.php`, layout, styling, and accessibility updates don't invalidate saved posts. If an attribute or saved inner-block shape ever needs a breaking change once the block is live on hundreds of pages, I'd handle it in four steps:

1. Add backwards-compatible attribute reading in `render.php` first so existing pages keep rendering before any content is migrated.
2. Keep the old `attributes` schema and `save()` in a Gutenberg `deprecated` entry with `isEligible()` and `migrate()` functions (needed because dynamic blocks returning `null` or `<InnerBlocks.Content />` won't fail markup validation on attribute-only changes) so opening a post in the editor upgrades it cleanly without a block validation warning.
3. Add serialized block markup fixtures covering both versions in PHPUnit (and JS tests for client migration logic).
4. Dry-run a WP-CLI migration using `parse_blocks()` and `serialize_blocks()` on a staging copy (per site across multisite), review the diff, and migrate in recoverable batches.

## Next steps for production

- Finish manual testing in **NVDA** (Windows), **VoiceOver** (macOS/iOS), and real Windows High Contrast mode.
- Validate the block inside the production block theme, real FSE templates, synced/unsynced patterns, and locked layouts, and decide how shared media should work if patterns are copied across sites in multisite.
- Test longer translated copy and full RTL locales end to end (Playwright currently exercises RTL via `dir="rtl"` on English demo copy).
- Add CI workflows running `lint:js`, `lint:css`, `composer phpcs`, PHPUnit, and Playwright across the supported WordPress and PHP version matrix (current CI only builds and deploys the Playground demo).
- Align the inline bootstrap scripts with production CSP headers (nonce via `wp_inline_script_attributes` or script hashes) if strict `script-src` is enforced.
