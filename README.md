# Wisdom Osara — Portfolio

A static portfolio built with HTML, CSS, and vanilla JavaScript. No build step or runtime packages are required. Fonts and images are served locally.

## Preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173.

## Update content

- `index.html`: page copy, project cards, contact details, metadata.
- `assets/css/portfolio.css`: visual styles and responsive layouts.
- `assets/css/identity.css`: the personal hero and opening animation.
- `scripts/intro.js`: opening sequence, skip behavior, and focus restoration.
- `assets/css/scroll-scenes.css`: pinned showcase and process section styles.
- `scripts/scroll-scenes.js`: stacked project panels, sticky process progress, and scroll-triggered text/image effects.
- `scripts/portfolio.js`: project preview content, navigation, motion, and accessibility preferences.
- `assets/images/projects/`: homepage screenshots from the product sites and the local portfolio redesign.
- `assets/images/`: original assets. The portrait is not displayed.
- `resumedev.pdf`: approved one-page CV, with current Properties Haven and Parallel roles. The résumé link includes a content version so returning visitors receive the updated file.

When changing a project, update both its HTML link/card and its entry in the `projects` object. Current selected products: Properties Haven, Parallel, Worlds, GrowLarge Digital, Wisdom Osara, Procure, Fredelle Jewels, and EMBER. Properties Haven, Parallel and Worlds show the technology stacks provided by Wisdom. Worlds is an iOS and Android mobile app with real-time calling and a Next.js companion website. The Properties Haven and Worlds project previews include App Store and Google Play links. GrowLarge’s stack remains unspecified until confirmed.

Animation follows the device’s reduced-motion preference automatically. The full-screen hero uses a full-bleed monochrome studio image, subtle image layering, floating navigation, a prominent name, and an oversized two-line “Full stack developer.” headline. A short creativity line and two links complete the introduction. It stays face-free. Anton is self-hosted alongside its OFL license. Five staggered shutters animate away before the hero reveals; skip and Escape dismiss them. Deep links and reduced motion bypass the intro. The mobile navigation covers the viewport with a curtain entrance and staggered links, locks background scrolling, and keeps keyboard focus in the menu until dismissal. Without JavaScript, content remains visible.

When every card fits with room to spare in the small viewport (`100svh`), project panels stick and stack vertically, gently scaling and dimming beneath the next panel. Panel height reserves space for the full stack of cards, and the fit check uses the same stable viewport measurement so browser controls do not change its decision while scrolling. Mobile images retain their compact aspect ratio after lazy loading. The About statement fills as it scrolls into view, followed by a short bio, résumé link, and a plain technology list. Three compact, full-width process rows reveal their background and titles with scroll progress. Reveals start when content reaches 68% of the viewport height and re-arm after it leaves below the screen. The work title reveals line by line. About/process/contact effects run from 68% to 25% of the viewport, keeping their motion visible while reading. Their end positions are capped to the available document scroll distance so the final process row and contact heading complete at the bottom. Contact text remains unclipped throughout its shorter entrance. Native scrolling also drives image depth and card stacking. Phone cards place the original project preview above the caption in the same sticky stack, with a circular project-details control. Short viewports or enlarged text that prevents the cards fitting retain normal flow; reduced motion disables the effects. Process title movement stays inside the section to prevent horizontal scrollbars during entrances. Arrow icons use SVG paths to avoid emoji substitution in Safari. No wheel interception or perpetual rendering loop is used.

The hero loads responsive WebP images: `studio.webp` (1536 × 1024, 80,822 bytes) or `studio-mobile.webp` (960 × 640, 31,280 bytes), selected by viewport and device pixel density. Both visual layers share the same cached image. The original JPEG is 376,842 bytes and is retained as a source asset, not loaded by the page.

`assets/images/studio.jpg` is a decorative AI-generated studio photograph, not a depiction of Wisdom’s actual workspace. Created with the built-in image generation tool. Prompt: “Landscape editorial photograph for a minimalist developer portfolio: a brushed aluminium laptop on a dark walnut desk in a quiet modernist studio, late afternoon sunlight, architectural shadows, olive-grey plaster, forest green shadows and warm ivory highlights. No people, faces, logos, text, or graphics.”

Legacy Bootstrap, jQuery, and WOW assets remain in the repository for reference, but the redesigned page does not load them.

Procure is a personal procurement project built with Next.js, React, TypeScript, Supabase and PostgreSQL. Its public preview is live; company accounts are not enabled yet. The project dialog states that limitation.

## Project cards and previews

Each card frames the original project screenshot at its native proportions. The project dialog shows the original product image, technology stack, and available links. It animates from the activation point and returns keyboard focus to the card on close.

## Hero captures

Captured from the rendered websites on 2026-09-17. JPEGs are the production assets; PNGs retain the original browser screenshots.

- `properties-haven`: https://www.propertieshaven.com/
- `parallel`: https://www.useparallel.com/
- `worlds`: https://wrlds.co/
- `growlarge-digital`: https://www.growlargedigital.com/
- `wisdom-osara`: http://127.0.0.1:4173/ (the new design); its card links to https://wisdomosara.com/.

The old archive is no longer displayed. Original source images remain in the repository.

Procure’s homepage screenshot was captured from https://procure-platform-nine.vercel.app/ on 2026-10-06 and is stored as `assets/images/projects/procure.jpg`.

Fredelle Jewels is a Next.js App Router storefront built with React, TypeScript, and CSS animations. Customers browse jewelry and open Instagram to place orders. The card and dialog use `assets/images/projects/fredelle-homepage.webp`, captured from the live homepage at https://fredelle-jewels.vercel.app/ on 2026-12-01.

EMBER is a fictional fire-grill restaurant concept built with Next.js, React, TypeScript, Express, MongoDB, and GSAP. The public landing page and menu are live at https://ember-restaurant-iota.vercel.app/; hosted ordering and online payments are not enabled, as checked on 2026-10-14. The project dialog states that limitation. Its homepage screenshot, captured on 2026-10-07, is stored as `assets/images/projects/ember.png`.

## Pinning regression checks

With the preview server running and Playwright plus its browsers available, run `node tests/work-pinning.cjs` for Chromium and `TEST_BROWSER=webkit node tests/work-pinning.cjs` for WebKit. `CHROMIUM_EXECUTABLE_PATH` can select an existing Chromium binary. Run `node tests/project-dialog.cjs` with the same browser selection for the detail interaction. The pinning checks cover scrolling down and back up through all cards after images load, viewport resizing, simulated browser-control height changes, orientation changes, reduced motion, and enlarged text. Browser automation does not replace a physical mobile browser toolbar check.
