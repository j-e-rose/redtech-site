# REDTech Solutions

Static marketing site at https://redtech.app. No build step or runtime dependencies.

## Local preview

Run `python3 -m http.server 4173 --bind 127.0.0.1`, then open http://127.0.0.1:4173.

`index.html` contains the content. `assets/site.css` holds the design, and `assets/site.js` adds the featured-project tabs, project filters, challenge picker, phone menu and action bar, native image dialogs, scroll reveal, and the project brief builder. Case details and FAQs use native disclosure elements. Core content, portfolio details, calendar, and email links remain available without JavaScript. Fonts are self-hosted with their licenses in `assets/fonts/`.

### Design

Sizes are fluid (`clamp`), so one set of rules serves phone, tablet, and desktop; the few media queries change layout only (860px for two-column sections, 1000px for the split hero, 920px for the menu, 719px for phone-only behaviour). Colors are tokens on `:root` with a dark set under `prefers-color-scheme: dark`; there is no theme toggle. Body text is 16 to 17px and nothing readable is under 12px. Tap targets are at least 44px.

On phones the menu is a full-height sheet under the header, the five secondary projects and the three engagement cards are swipeable rows, and a bottom bar offers "Start a brief" and "Book a call" once the hero has scrolled away (it steps aside for the menu, the contact section, and the footer). Scroll reveal only hides blocks that are below the fold when the script runs, so content never depends on it; it is off under reduced motion.

### Portfolio

Seven projects. Ember and Ember Feedback are the two flagship cases at the top of the work section and in the hero tabs; the other five follow. Each project has an `id="case-…"` anchor that older links rely on, and a space-separated `data-category` (`ai`, `platforms`, `analytics`) that the filters read. Update the filter counts in `index.html` when a project is added.

The challenge picker connects four common problems to relevant portfolio examples. Project deep links reveal filtered projects and expand their stories. Service, project, and engagement links carry their context into the brief builder; typed details are retained when visitors return to editing. Visitors review the brief before opening a prefilled email draft, or copy it for use in their own mail client. Brief content stays in page memory: there is no form backend, browser storage, or automatic sending. Analytics records fixed link placements, never the brief text; internal exploration and outbound contact clicks are separate events.

### Screenshots

The WebP screenshots are optimized copies; full-size previews use the PNGs. The five older PNGs are redacted portfolio assets: preserve their redactions when replacing images. The Ember and Ember Feedback images contain no real data. Ember was rendered from its web client with a made-up question and figures and its header relabelled "Sample data"; Ember Feedback was rendered from its fixtures-only build (a fictional course and students), and even so the student's name, initials, submission note, and a person's name inside the sample paper are blurred in the page before capture, so nothing in the image reads as a real student's record. Keep that blur when recapturing, and give a replaced screenshot a new file name so no browser keeps showing the old one. Recapture them the same way, never from the live services. Portfolio work includes both institutional and consulting projects, owned by their respective organizations.

## Deployment

CSS and JavaScript URLs in `index.html` include the first 12 characters of each file’s SHA-256 hash as a `v` query parameter. Refresh those values whenever either file changes, so returning visitors cannot combine new markup with cached assets. Firebase serves the root page and HTML with `Cache-Control: no-cache`.

Pushes to `main` deploy through `.github/workflows/deploy.yml` to Firebase Hosting site `redtech-strategy`, project `studio-8747237902-e6930`, owned by `justin.edw.rose@gmail.com`. The repository is `j-e-rose/redtech-site`. This is separate from SEU's GCP projects.

Verify desktop and phone layouts in light and dark, the phone menu and action bar, the hero tabs, all four challenge choices (including arrow-key selection), category filters, deep links (including one to a card inside a phone swipe row), keyboard navigation, FAQ disclosures, and image dialogs before pushing. Check that the page never scrolls sideways at 320px. Check brief topic/stage context, required text, review/edit, email encoding, and clipboard feedback without sending a test inquiry. Run `node --check assets/site.js` and `git diff --check` for basic source checks. Analytics runs only on the production hostnames; local and preview hosts are excluded.

To roll back a release, revert its commit and push to `main`, then verify the Firebase deploy workflow completes successfully.
