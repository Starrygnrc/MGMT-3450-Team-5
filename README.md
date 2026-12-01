# Salt Glow Customer Studio

A responsive customer relationship and marketing workspace inspired by Salt Glow's Instagram presence, @saltglow661. The site combines customer interests, campaign planning, and follow-up tasks in a cream, gold, and forest-green interface.

## Run locally

Requires Node.js 20.19+ or 22.12+ (validated with Node 24).

```sh
npm ci
npm run dev
```

The development server listens on port 5173 by default. For a production build, run `npm run build`; `npm run preview` serves the generated `dist/` directory. Deploy `dist/` to a static website host.

## What works

- Overview counts calculated from the current workspace data.
- Add and edit contacts, track their interests and inquiry stages, record marketing permission and notes.
- Search and filter contacts; export the matching rows as CSV.
- Create and edit campaign captions, intended audience, channel, review status, and planned date.
- Copy campaign captions for manual sharing.
- Add, complete, and delete follow-up tasks.
- Browser persistence and responsive layouts for phones and desktops.
- Original three Instagram drafts retained and loaded into the campaign planner.
- Today's Appointments: a fictional staff schedule with editable statuses, preparation tracking, automatic browser saving, summary counts, service/visit-type filters, and a confirmed demo reset.

## Today's Appointments — Genaro's focused contribution

Genaro's contribution adds the **Appointments** screen to the existing Customer Studio. It builds on the previous contributors' customer management, marketing, follow-up, and separate website work; those features remain in place. Open Customer Studio with `npm run dev`, visit `http://localhost:5173`, and choose **Appointments** in the navigation.

The screen lists six fictional appointments from earliest to latest, using Salt Cave Session, LightStim Red Light Session, and Private Shopping Experience. Each appointment shows the time, guest name, service, preference/preparation summary, first-time or returning guest label, standing reservation and preparation-needed labels where applicable, and a demonstration status. Open **Complete notes** to read the full notes; it also works with the keyboard. Four summary cards count the full day's appointments, first-time guests, standing reservations, and appointments still requiring preparation. The initial preparation count is 2 (Avery Linden and Jules Rowan); completing their preparation reduces it to 1, then 0. Robin Ashford does not require preparation. Service and visit-type filters combine; **Reset filters** restores the full list. Counts continue to describe the whole day when filtered.

**All appointments, names, statuses, and notes are fictional demonstration data.** No contact information is needed for these examples. The same sample schedule is presented for each local day, with the current date taken from the browser when the screen opens. Times are local display times, not availability slots. Visit types can overlap: a first-time guest can also require preparation. A standing reservation label describes the sample arrangement; it does not create future appointments. Filters reset when leaving the screen. Appointment names, times, services, and notes remain read-only; only the demonstration status and preparation progress can be changed.

Staff can choose **Awaiting confirmation**, **Confirmed**, **Checked in**, **Completed**, or **Cancelled** for each appointment. Only Avery and Jules have a **Preparation completed** checkbox: checked means **Prepared**, and unchecked means **Preparation needed**. It can be unchecked to correct a mistake. The preparation filter shows outstanding preparation only; marking a filtered appointment prepared removes it from that filtered list. Other filters and expanded notes remain in place while updating a visible appointment. Cancelled and Completed shopping appointments show a neutral **Preparation closed** label, have no preparation checkbox, and are excluded from the outstanding-preparation count and filter. Their previous preparation state is retained: returning to Awaiting confirmation, Confirmed, or Checked in restores either Prepared or Preparation needed and the normal checkbox. Closing a visit does not erase its progress or falsely mark preparation complete. All six demonstration visits remain in the daily appointment total.

Changes save automatically under the separate localStorage key `saltglow-appointments-v1`. The existing Customer Studio key, `saltglow-studio-v1`, is never changed by appointment controls. Each saved record contains the browser’s local calendar date alongside appointment progress. Progress persists across navigation and refreshes only for that same local day. Records dated before or after today, and older undated records, are ignored, restoring the default fictional schedule (including 2 appointments needing preparation). An open dashboard also rolls over at local midnight; the date is rechecked before any edit so a delayed background timer cannot carry yesterday’s work into today’s saved record. The date uses local calendar fields rather than UTC. When a new day begins, only appointment progress resets; customer, campaign, and follow-up storage is unaffected. Different browsers, devices, or origins (including different ports) do not share progress. Clearing browser storage removes it. Invalid saved records fall back to safe demonstration defaults. If storage is blocked or full, the screen warns that saving failed; changes may be lost when leaving or refreshing, and previous saved progress may return.

**Reset demo appointments** asks for confirmation, then restores only appointment statuses and preparation progress to the supplied examples. It removes only the appointments storage key, preserves the current filters, and leaves customers, campaigns, follow-ups, and unrelated browser storage unchanged. **Reset filters** only resets filters; it does not change saved progress. These local updates do not send notifications or change real reservations, and there is no shared staff synchronization or audit history.

This dashboard is **not connected to the public website** in `salt-glow-website/`, Instagram requests, or the existing saved contact records. It is **not a real reservation system**: it does not book, send, confirm, cancel, synchronize, or check availability. Its data is independent of existing customer/campaign/follow-up browser storage.

Real business use would require authenticated staff accounts and role-based access, a shared database with persistent guest/appointment identifiers and reliable backups, and privacy rules for consent, data minimization, retention/deletion, encryption, and access auditing. A secure website-to-server integration would need to validate appointment requests, distinguish requested from confirmed visits, handle time zones and recurring schedules, prevent booking conflicts, and provide an authorized staff confirmation workflow. These are future team integration decisions, not part of this demonstration. Do not put real customer, health, or payment information into the prototype.

The implementation is isolated in `src/appointments-data.js` (examples), `src/appointments.js` (screen behavior), `src/appointments-storage.js` (isolated progress storage and allowed statuses), and `src/appointments.css` (styling). Only the existing `src/main.js` needs integration changes for navigation, the screen heading, mounting the component, and making the home logo return to Overview. Appointment CSS also allows the shared mobile navigation to wrap to accommodate the additional item.

Focused tests in `tests/appointments.spec.js` cover chronological ordering, all summary counts, services and status display, guest/standing/preparation labels, combined filters and empty/reset results, keyboard access to complete notes, status/preparation changes and same-day persistence, previous-day/undated/future-dated storage, local-versus-UTC dates and live midnight rollover, Cancelled/Completed preparation closure and restoration for every active status, confirmed/cancelled reset behavior, preservation of existing saved data and navigation, invalid or unavailable storage, browser errors, and layouts from 320 to 1440 pixels wide. Run `npm test` and `npm run build` at the root. Separately run both commands inside `salt-glow-website/` to verify the public website; the root test command does not include that separate project.

The workspace starts with **fictional sample contacts**. It saves data only in this browser's local storage. It does not synchronize between teammates, connect to Instagram, send messages, publish scheduled posts, accept bookings, or collect real leads. Do not use this prototype to store sensitive or real customer data. Production use requires authentication, authorized team access, a shared database, privacy controls, and approved social integrations. CSV export is provided for the current filtered list; consent is recorded, not automatically obtained.

Salt Glow's current location, availability, prices, and health claims have not been verified. Campaigns remain drafts pending business review. The generated flyer and decorative artwork are concepts, not photographs of the actual premises; no group package or included refreshments is promised. Confirm imagery accurately represents any promoted experience. The lotus/leaf styling is illustrative, not an official logo asset. Optional Google Fonts have system font fallbacks.

## Verification

```sh
npx playwright install chromium
npm test
npm run build
```

With system Chromium, use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test` instead of downloading a browser.

Browser tests exercise contact creation/editing/persistence/filtering/export, campaign creation, task completion/persistence, mobile layout, image loading, and modal controls. In constrained environments, set `npm_config_cache` and `PLAYWRIGHT_BROWSERS_PATH` to writable directories under `/tmp` or `/workspace`.

## Team collaboration

Use the existing checkout. Read `AGENTS.md`, fetch and incorporate current remote changes safely before editing, and fetch again before pushing. Preserve teammates' work; never force-push.

## Publish a shareable website

A GitHub Pages workflow is included. A repository administrator must first choose **Settings → Pages → Build and deployment → Source → GitHub Actions** (Pages availability depends on the repository's visibility and plan). Then run **Actions → Deploy Customer Studio to GitHub Pages → Run workflow**, or push to `main`. The deployment job displays the actual website URL after success. This repository's default project URL would be `https://jaw6027.github.io/MGMT-3450-Team-5/`; it is not live until Pages is enabled and deployment succeeds. No secret or access token needs to be added for the included workflow.

The production build uses relative URLs so assets work under the repository's project path. Publishing this prototype does not add authentication or shared customer storage.
