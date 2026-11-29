# GC’s Farmhouse · Independent website concept

John Curbi created this portfolio project to explore how an editorial hospitality website can guide visitors through an illustrated stay, gathering and travel-planning experience. It is an independent concept without affiliation or authorization from GC’s Farmhouse. The Contemporary Heritage design pairs upright Fraunces with Manrope, natural material references and a photographic editorial layout.

Astro and TypeScript render ten static content pages and a custom 404. The project uses AI Web Development Toolkit v1.0.0 at `af291135b07edb235fd56d8b812bf23b9edfa97e`. Typography uses locally served WOFF2 files with SIL Open Font License notices. The illustrations depict a fictional farmhouse. Responsive AVIF, WebP and JPEG variants include adjacent illustration captions.

The inquiry demonstration creates a read-only planning summary from three predefined selections. It uses page memory and requests the browser clipboard only when the visitor chooses Copy summary. The site offers no reservations, live availability or request submission.

## Local verification

The Phase 7D candidate was verified with 100 Playwright tests at each of the two mount paths across Chromium, Firefox, desktop WebKit and mobile WebKit. The 56 separate axe scans reported zero violations. Native 400% zoom passed on all eleven routes, including the custom HTTP 404. The ten content pages scored 97–100 for Lighthouse Performance and 100 for Accessibility and Best Practices. The high-density mobile Home transfer was about 379 kB in local Chromium. These are laboratory results. NVDA and physical Android/iPhone checks require separate device review. Automated checks cover tested rules and states.

## Motion

The site uses CSS transitions and selectively observed, one-time entrances for editorial content below the fold. The opening hero renders immediately. Reduced motion removes editorial entrances, image zoom and stagger. The content and native controls remain available when JavaScript or the observer is unavailable.

The Phase 7D.1 browser suites passed 132 tests per mount across Chromium, Firefox and the desktop and mobile WebKit profiles. Separate axe scans reported zero violations. The isolated mobile Home transfer was about 380 kB. The shared motion runtime adds 566 gzip bytes on Home.

### Navigation

Same-page pointer and touch links use native smooth scrolling when motion is allowed. Skip links and keyboard activation move immediately. A circular Back to Top link can float when its viewport corner is clear, with an in-flow footer position for compact layouts, occupied corners and script-disabled browsing. Both mounts passed 164 browser tests.

## Local development

Use Node 22.23.4 and `npm ci`. Full source builds require separately provided, approved local illustration masters and the matching manifest under `.review/photography/originals/`. With those inputs, run `npm run check`, `npm run build`, then `npm run preview -- --host 127.0.0.1`. Set `SITE_BASE=/gcs-farmhouse-concept/` for a project-path build.

A reviewed public snapshot, if authorized and present as `release-candidate/`, can be previewed without the original image masters. Copy it to a fresh `dist/`, set `SITE_BASE=/gcs-farmhouse-concept/`, and use the same preview command. Use `npm run test:preview` and `npm run audit:lh` sequentially. Local source validation uses `python -B scripts/check_publication.py --output dist` with `--base /gcs-farmhouse-concept/` for the prefixed build.

## Publication safeguards

The only release mode is `concept`. Every HTML page carries `noindex, follow` and a visible independent concept notice. The prepared Pages workflow requires explicit publication authorization, the reviewed main revision and the approved snapshot digest. The proposed GitHub Pages address is `https://johnnydeep27.github.io/gcs-farmhouse-concept/`. Phase 7D prepares the release candidate locally.

