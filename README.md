# Customer Journey Stepper

A full-width Gutenberg section for walking visitors through a three-to-six-stage journey, pairing each stage's copy with an image. Visitors can click or arrow through the stages on their own, or let an optional autoplay timer handle it. Everything is built on native WordPress Block API v3, dynamic PHP rendering, and the WordPress Interactivity API.

## Try the demo

### Live in the browser

Open the hosted WordPress Playground demo directly in your browser (no local setup needed):

https://playground.wordpress.net/?blueprint-url=https://martyhelmick.com/customer-journey-stepper/customer-journey-stepper-playground.zip

That link loads a fresh WordPress Playground instance logged in as admin, installs the built plugin from GitHub Pages, imports four demo WebPs with alt text, and opens `/journey-stepper-demo/` with two journeys: a dark manual one on top, and a light one below that advances every 4.5 seconds. Hit **Edit Page** in the admin bar to try editing the same blocks in Gutenberg.

### Run locally with Playground CLI

From the plugin directory, use Node.js 22.22.2+ (22.x), 24.15+ (24.x), or 26+ with npm (I tested the build on Node.js 26.15.1):

```sh
npm ci
npm run demo:bundle
npx @wp-playground/cli@3.1.73 server --blueprint=./customer-journey-stepper-playground.zip
```

Once Playground is up, open `/journey-stepper-demo/` at the local address it prints. Use a fresh Playground session each time you re-import.

### Install on a WordPress site

Requires WordPress 6.8+ and PHP 7.4+. Upload `customer-journey-stepper.zip` under **Plugins → Add Plugin → Upload Plugin** and activate it. The Playground archive is separate and only wraps the demo environment.

- `npm run plugin-zip` builds the plugin and zips up the manifest, both blocks, the starter pattern, demo assets, license, and this README.
- For local development, clone the repo into `wp-content/plugins/customer-journey-stepper`, run `npm ci` and `npm run build`, and activate it. `npm run start` watches and rebuilds while you edit. Compiled files aren't committed.
- You only need Composer if you want to run the PHP checks.

## Editing a journey

1. Insert **Customer Journey Stepper** or the **Customer Journey Stepper (4 Stages)** starter pattern. New inserts start full width, while existing alignment choices stay put.
2. Edit the heading and intro right on the canvas. Use the block toolbar to change the section heading level (stages automatically take the next level down) and align the header left, center, or right.
3. Click a stage's numbered preview button, or pick a stage by name in List View, to edit its label and description inline. Drag an image into the preview area or use **Upload** / **Media Library**. A 4:3 image fills the frame edge-to-edge, and other aspect ratios scale to fit without getting cropped.
4. Click the image or its stage to bring up the stage toolbar and **Stage image** sidebar panel. **Replace** swaps the image and **Replace → Reset** clears it. You can keep the Media Library alt text, type an override, or mark the image decorative. Swapping attachments clears the old override and decorative toggle so stale alt text doesn't carry over.
5. Use **Add stage** below the list or open **Stages** in the toolbar. The block's controls stop at three and six stages. Reorder stages with the mover arrows or drag-and-drop in List View. If a native action takes you outside the range, you can still save a draft. Use **Add stage** to fill a gap. To remove a duplicate, select it and choose the numbered **Stages → Remove stage** command. Warnings about missing labels, descriptions, images, or alt text are advisory.
6. On the parent block, switch between **Dark** and **Light** styles and turn autoplay on or off. The interval defaults to 5 seconds and adjusts in half-second steps from 2 to 15 seconds. The editor itself stays still while you work.

## Design decisions

### Editing and storage

I split the block into a `meh/journey-stepper` parent that only accepts `meh/journey-stage` children so Gutenberg handles each stage's identity, ordering, and content directly.

I left the inner blocks unlocked because `templateLock: 'insert'` prevented List View drag-and-drop. Parent pattern and template locks still take precedence. In `contentOnly` mode, text and image attributes stay editable while structural controls, header alignment, and autoplay settings stay hidden.

The Visual and Code editors flag the first stepper outside the three-to-six range. Gutenberg disables final confirmation in the pre-publish panel and blocks live updates until every stepper is valid. Drafts and autosaves can keep unfinished work. The WordPress REST API checks the stage count for publication, scheduling, private posts, and live updates, even when pre-publish checks are off or a request only changes a draft's status. Each stepper counts only its direct Journey Stage children, even inside a Group.

Both block entry points share the active editor preview through React context, and each stepper mounts its own Gutenberg Slot where the active stage renders its image picker and preview. The active index is derived synchronously from the selected stage block so closing the previous stage and opening the next happen in the same render without a bounce. Previewing stages in the editor never changes which stage starts active on the front end.

The parent only saves `InnerBlocks.Content`, and the child's `save()` returns `null`. `src/journey-stepper/render.php` builds one interleaved sequence of stage headings, descriptions, and media regions on the server. It sanitizes inline copy with `wp_kses`, clamps heading levels and autoplay intervals, allowlists header alignment, escapes all attributes, and scopes every ID per instance. Empty steppers render nothing. If an editor ends up with more than six stages, the renderer caps output at six while leaving the extra blocks intact in the editor so nothing gets silently deleted.

Images are stored by attachment ID and resolved with `wp_get_attachment_image()` on the current site. That keeps domain URLs out of block attributes when moving between environments, though copying a pattern across sites in a multisite network still needs matching local attachments. Server rendering also keeps the HTML cache-friendly: no cookies, random IDs, front-end nonces, or follow-up requests for stage copy. The trade-off is that a headless front end would need either the rendered HTML or its own renderer.

### Interaction and accessibility

I went with a single-open disclosure pattern instead of an ARIA tablist, an ordered list, or radio buttons:

- A tablist separates the tab buttons from the descriptions and media panels, which either breaks reading order around rich copy or forces duplicate mobile markup.
- Wrapping each `<button>` in a heading (`<h3>` or `<h4>`) gives screen reader users a normal heading outline and degrades cleanly without JavaScript. Putting each stage and its media inside an `<ol>` / `<li>` would require `display: contents` to let the desktop media panel span all grid rows, and `display: contents` still strips list semantics in Safari/VoiceOver.
- Radio inputs carry form semantics ("pick a value") and can't safely wrap links inside descriptions.

Each `<button>` keeps a static accessible name (just the stage label), uses `aria-controls` pointing to its description and media region, stays in the Tab order, and stretches its click target across the full `.meh-stepper__stage` row via `::after` while leaving open descriptions selectable and links clickable. Each media `role="region"` points `aria-labelledby` to its stage's label span.

- **Keyboard and screen readers:** Follows the WAI-ARIA accordion manual-activation pattern: arrow keys move focus to the previous or next stage and wrap (flipping `ArrowLeft` and `ArrowRight` in RTL layouts), **Home** and **End** jump to the ends, and **Enter** or **Space** expands the focused stage. The active stage sets `aria-current="step"` and points `aria-describedby` at its description so screen readers announce the copy automatically both on focus and on activation; collapsed stages point `aria-describedby` at a `hidden` status span ("Completed step." or "Upcoming step."). Keeping button names static and separating focus movement from expansion avoids the duplicate heading announcements that happened in Orca on both Firefox and Chromium when status text mutated inside the button. Automatic advances never steal focus or fire live-region announcements.
- **Visual states and narrow screens:** Completed stages show checkmarks, the active stage gets a filled badge and expanded copy, and upcoming stages use outlined numbers. Below `52rem`, stages stack as a vertical accordion so every stage label stays visible (avoiding hidden-label WCAG 2.5.3 issues on phones and at 200% zoom) and the active image sits right under its own description, matching the narrow editor layout.
- **Autoplay:** On wide layouts, the vertical line fills from the active badge toward the next one while completed segments stay filled, and the last stage holds for a full interval before wrapping back to stage 01. Hovering the stepper grid (not the outer full-width section margins), focusing inside the block, switching tabs, or scrolling the grid out of view pauses playback in place and holds the progress bar; once clear, it resumes from the remaining time. Narrow containers (`< 52rem`) disable autoplay so expanding accordion rows don't shift the page while someone is reading. Clicking or selecting any stage stops autoplay for that journey until reload, and `prefers-reduced-motion` turns off autoplay and transitions altogether.
- **No JavaScript and script failures:** Every stage renders in document order. A short inline script after the grid sets `data-meh-pending` while the view module loads. If the module fails or stalls, the marker expires and every stage becomes readable again. A late module leaves that layout alone. If CSP blocks the inline script, all stages stay visible. Sites using a nonce can supply it through WordPress's `wp_inline_script_attributes` filter. Sites using a CSP hash should refresh it when the inline script changes.

### Styling and layout

Spacing, wide width, and heading styles come from `theme.json` presets. Block supports cover alignment, color, spacing, and typography, with default block background and text rules wrapped in zero-specificity `:where()` selectors so `theme.json` block styles override cleanly. The section heading inherits the theme's own heading element styles and the intro uses `--wp--preset--font-size--large` at `1.5` line height, while stage labels and descriptions respond to the block's typography controls.

Default Dark and Light styles use verified color pairs so a low-contrast theme accent (like Twenty Twenty-Five's pale yellow `accent-1`) won't break contrast. A theme can override either palette by setting `settings.custom.journey.dark.accent` and `accentContrast` together (or the `light` pair), plus optional `bg`, `fg`, and `surface` tokens. Upcoming badges use transparent backgrounds, and if an editor picks a custom background or text color through Block Supports, internal borders, surfaces, connectors, and active badges adapt via `currentcolor` and `color-mix()` so everything stays legible on arbitrary swatches. You should still spot-check custom combinations against the real background.

The layout switches from a single-column accordion to two columns at a container width of `52rem`. On wide screens, I wanted inactive stages to stay compact like the editor and glide open smoothly without animating `grid-template-rows` or causing autoplay CLS. To do that, desktop descriptions sit out of flow, upcoming stages slide via `transform: translateY()`, vertical connectors scale in lockstep via `transform: scaleY()`, and a flexible trailing grid track reserves space for the tallest description so the grid and 4:3 media panel never change height.

The inline script measures the descriptions once and checks again if fonts finish loading before `view.js` is ready. The tallest description sets the reserved space, while the first description sets the gap to the next button. Only `view.js` watches for resizes. A resize during a slow download can therefore leave the initial measurements out of date until the module loads.

Inactive media panels stay `display: none` so native `loading="lazy"` defers their images until needed, and desktop swaps fade in with `opacity` where `@starting-style` is supported.

## Verification

### Incremental page weight

The current view module is 5,520 bytes (2,197 gzipped) and the stylesheet is 14,220 bytes (2,777 gzipped). WordPress inlined the stylesheet on the local Ipsum demo.

The table below records the earlier baseline before the hydration changes. I compared an empty control page (same title and template) against the two-stepper demo in fresh browser contexts on WordPress 7.2 with Ipsum 1.0. Both journeys reuse the same four images. Byte sizes use `gzip -n -c` for build files and the difference between separately gzipped HTML responses for the document.

| Item | Original | Gzip or encoded image |
| --- | ---: | ---: |
| `build/journey-stepper/view.js` | 5,211 | 2,112 |
| `build/journey-stepper/style-index.css` | 12,449 | 2,734 |
| Both plugin assets | 17,660 | 4,846 |
| WordPress Interactivity API runtime, shared | 46,447 | 17,345 |
| Additional HTML, **including inline CSS** | 36,504 | 4,947 |
| First WebP (`768×576`, 1280px and 390px at DPR 1) | 15,564 | 15,564 |

The initial weight increase in that baseline was **57,279 B** raw and **22,623 B gzipped** at both 1280px and 390px. Adding a layout-aware `sizes` attribute lets desktop pick the `768×576` WebP instead of the full `800×600` file. Those totals count the HTML diff, one view module, and one WebP (the CSS is already inlined in the HTML). Ipsum's navigation block already loads the Interactivity API runtime on both pages; on a page that doesn't otherwise use it, allow another 17,345 B gzipped.

Resource Timing showed two extra non-blocking requests on initial load, and the control page loaded no stepper CSS or JS. The first image in each stepper loads eagerly with `sizes` matched to the 7/12 desktop panel, and I leave `fetchpriority` unset at block render time so WordPress core's `wp_filter_content_tags()` decides `fetchpriority="high"` across the whole page. That way a stepper leading the page gets promoted automatically, while one placed below a hero doesn't fight the hero for LCP bandwidth.

### Load and playback

Playwright delays `view.js` at 900, 960, 1024, and 1280px and checks the grid height, button positions, following section, and layout-shift entries. Extra cases cover five, six, and ten lines of copy in active and inactive stages.

The earlier Lighthouse 13.9.1 baseline used one cold run per preset on the local Studio site. The LCP element differs between the empty control and demo pages on desktop, so these aren't a head-to-head speed claim.

| Page | Performance | Accessibility | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile control | 88 | 100 | 3.9 s | 0 | 0 ms |
| Mobile demo | 86 | 100 | 4.2 s | 0 | 0 ms |
| Desktop control | 100 | 96 | 0.8 s | 0.00014 | 0 ms |
| Desktop demo | 100 | 96 | 0.4 s | 0.00014 | 0 ms |

The 0.00014 desktop CLS and 96 desktop accessibility score both come from Ipsum's header navigation and match the empty control page identically. The plugin added zero render-blocking requests and 0 ms TBT across both presets. Delaying the theme webfonts separately used to move the media panel by 30–38px before the copy-sizing fix; the Playwright regression test now checks for under 1px of movement at 390, 1024, and 1350px.

Before the layout work, unprompted playback shifted controls by 396px at 390px and 97px at 1280px (largest mobile shift entry: 0.334). At 1280px, the Playwright test now watches two full autoplay cycles, checks that inactive stages stay compact while the grid and media panel stay still, and verifies zero layout-shift entries from the grid. At 390px, it checks that every stage label stays visible, the active image sits between its description and the next stage, and autoplay stays off below `52rem` (resuming and stopping cleanly across resizes).

### Accessibility

- axe-core 4.14.1 scoped to both instances reported zero WCAG 2.2 A/AA violations at 320, 390, 640, and 1280px. Contrast checks cover both variations under Ipsum, Twenty Twenty-Four 1.7, and Twenty Twenty-Five 1.6 palettes, plus custom `.has-background` / `.has-text-color` overrides.
- At 200% zoom on a 1280px window (640px CSS viewport), every stage expands cleanly with no horizontal scrolling and the active image sits directly below its description. Chromium forced-colors emulation keeps the 3px focus ring, completion checkmark, and distinct active badge.
- Tested live with **Orca 51.2** (AT-SPI2 2.62.2) on Linux across Chromium and Firefox. That pass caught repeated heading announcements from mutating status text inside the button and missed stage descriptions in Focus mode, which led to static button labels, `aria-current="step"`, `aria-describedby` wiring, and manual-activation arrow navigation. Verified landmarks, media region naming, decorative image skipping (`alt=""`), `inert` link skipping, silent autoplay / focus pause, and Gutenberg editor control labels.
- **Still open for manual verification:** Repeat the screen-reader pass with **NVDA** and **VoiceOver** (Tab, arrows, Home, End, Enter, Space) and verify zoom and high contrast on a real Windows machine.

### Run the checks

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

Playwright targets `/journey-stepper-demo/` by default (override with `STEPPER_DEMO_PATH`) and picks up `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, system `/usr/bin/chromium`, or Playwright's bundled browser. To include the editor tests, point `WP_STORAGE_STATE` at a private storage-state file from a logged-in editor on the same disposable site, kept outside the repo and web root. The editor tests expect an English UI, the iframe canvas, at least two images in the Media Library, and permission to create and delete temporary drafts and test private publication.

## Future changes

Since front-end markup lives in `render.php`, layout and HTML tweaks don't invalidate saved posts. If an attribute or saved inner-block shape ever needs a breaking change, I'd add backwards-compatible attribute reading in `render.php` first, keep the old schema and `save()` in a Gutenberg `deprecated` entry with a `migrate` function, and add serialized fixtures for both versions. For a rollout across hundreds of pages, I'd dry-run `parse_blocks()` and `serialize_blocks()` on a staging copy, verify the diff, and migrate in recoverable batches.

Before shipping this to production, I'd finish the manual NVDA/VoiceOver and Windows High Contrast checks, test long translated copy and RTL pages in a full RTL locale, run the matrix of supported WordPress versions in CI, and test the block inside real FSE templates, synced patterns, and locked layouts with the production theme and Media Library.
