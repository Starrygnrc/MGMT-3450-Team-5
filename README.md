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
- Today's Appointments: browse local dates, add/edit/move/remove fictional appointments, track status and preparation, filter schedules, and reset only the selected date; changes save in this browser.

## Today's Appointments — Genaro's focused contribution

Genaro's Appointments section builds on the previous contributors' Customer Studio, marketing, follow-up, and separate website work. Start Customer Studio with `npm run dev` and choose **Appointments**. The screen opens on the browser's current local calendar day. Use **Previous day**, **Today**, **Next day**, or **Selected date** to view another date. The heading and four summary cards describe the selected date. Service and visit-type filters affect the list; summary totals always cover the complete selected date. Changing dates resets filters and expanded notes. Neither filters, expanded notes, nor the selected date are saved.

Today starts with the six original fictional appointments unless a schedule for that date has already been saved. Other dates start empty. Saved schedules remain available across navigation, page refreshes, and changes of local day; midnight creates today's defaults only if no schedule for the new date exists. If you were viewing today at midnight, the screen follows the new day. If you were reviewing another date, it stays selected. Explicitly saved empty schedules remain empty until an appointment is added or today's defaults are reset. The date uses local calendar fields rather than UTC.

**Only enter fictional demonstration information. Never enter real customer, health, or payment information.** Use **Add appointment** to enter a fictional name, local date/time, one of the three services, status, first-time/returning guest, optional standing frequency, optional preference summary and complete notes, and whether preparation is required. Guest name, date, time, service, status, visit type, and preparation choice are required. Errors are described beside fields and focus moves to the first invalid field. The form supports keyboard navigation, Escape, Cancel, and Close. Guest names are limited to 100 characters, summaries to 150, and notes to 2,000. Entered text is escaped when displayed, including inside the editor.

**Edit** changes the same fields; changing the date moves that appointment to the selected destination and shows that date. Records are sorted by time, then guest name for ties. Same-date changes preserve filters, so an edited or added visit may be hidden by the current filters; reset filters to see it. **Remove** asks for confirmation and removes only that appointment from its date. Dates and times are demonstrations: past dates and overlapping times are allowed, and there is no availability checking. A standing frequency is a descriptive label and does not generate additional appointments.

Staff can choose **Awaiting confirmation**, **Confirmed**, **Checked in**, **Completed**, or **Cancelled**. Preparation-required appointments have an accessible checkbox showing **Preparation needed** or **Prepared**. Initially only Avery Linden and Jules Rowan require preparation; newly added or edited appointments can require it too. The outstanding-preparation count and filter exclude prepared, Cancelled, and Completed visits. Closed visits show **Preparation closed**, with no checkbox. Reactivating them restores their previous preparation state. Editing other fields retains preparation progress while the requirement remains enabled; turning the requirement off clears that progress. All appointments, including closed ones, remain in the total for their date.

**Reset demo appointments** asks for confirmation and affects only the selected date. For today it restores the original six visits and default progress, replacing any additions, edits, or removals on that date. For another date it saves an empty schedule for that date. Other dates and Customer Studio information remain unchanged. **Reset filters** only resets filters.

### Browser storage and migration

The versioned key **`saltglow-appointments-v2`** stores `{ version: 2, dates: { "YYYY-MM-DD": [appointments] } }`. Each appointment contains only its ID, date/time, fictional guest, service, status, visit type, standing label, summary, notes, and preparation requirement/progress. An optional `customerId` links a visit to an existing Customer Studio contact. Older v2 records without that field remain valid and unlinked; no automatic name matching occurs. Appointment storage still writes only its own key. The small studio bridge uses the existing live customer/task state and its existing save function when a linked follow-up is explicitly created.

If no v2 data exists, valid dated progress from **`saltglow-appointments-v1`** is applied to the original examples on its recorded local date. This includes historical dates; it does not apply yesterday's progress to today. The v2 copy is saved when storage is available. The old key is retained unchanged, and v2 takes priority thereafter, so removed appointments do not reappear through repeated migration. Undated/unreadable legacy data and unsupported v2 formats fall back safely with a warning. Invalid individual v2 records are skipped while valid records remain available. No unreadable data is overwritten automatically; a subsequent explicit appointment change or reset saves the displayed valid schedules.

Progress is local to the same browser and site origin (different ports count as different origins). There is no cross-device synchronization or simultaneous-editor conflict handling. Clearing browser storage removes saved schedules; historical records are not automatically purged. If storage is blocked or full, a clear warning says saving failed. Changes remain visible on the mounted screen but may be lost when leaving or refreshing, and older saved data may return. Large histories can eventually reach the browser's storage limit.

This section is **not connected to the public website** in `salt-glow-website/` or Instagram. Existing CRM contacts can now be explicitly linked through the studio bridge described below. It is **not a real reservation system** and does not send messages, create real bookings, or collect real leads. Production use would need authenticated staff roles, a shared database with backups, privacy/retention/access rules, secure website integration, time-zone and recurring-booking logic, availability/conflict checks, and an authorized confirmation process. Those remain future team decisions.

### Customer-linked appointments and follow-ups

This addition complements the group's existing customer and task features. In **Add appointment** or **Edit**, choose **Customer link (optional)** to select an existing fictional customer. Their recorded name fills the guest-name field and stays read-only while linked. Preferences and complete notes remain specific to the visit and are not copied or overwritten. Choose **No linked customer** to enter an independent fictional guest. The six original appointment examples remain unlinked until staff explicitly choose a customer.

Links use stable customer IDs, so two people with the same name can be distinguished using their email labels. Renaming a customer updates the linked label/display name without changing the reference. Existing appointment data remains intact if a customer becomes unavailable; the screen explains the missing link and prevents a new follow-up until staff select an existing customer. Editing an unavailable link requires selecting another customer or explicitly unlinking it. Linking, unlinking, and ordinary appointment edits do not change CRM contacts, campaign drafts, or tasks.

For a linked visit, choose **Create follow-up**, review or edit the task title and optional details, then choose **Save follow-up**. This appends a task through Customer Studio's existing saving function, using its current state. It does not write a separate copy of the shared workspace. The existing Follow-ups navigation count updates, and **View follow-ups** opens the normal task screen. The task displays a customer-details button and its appointment date/time/service at creation. Existing task completion and deletion controls continue to work.

One open follow-up is allowed per customer/appointment pair. A completed or deleted follow-up allows another to be created deliberately. Existing tasks are never silently reassigned, removed, or rewritten when an appointment is moved, edited, unlinked, removed, or reset. Their appointment details are snapshots from task creation. Reassigning a visit to another customer permits a new follow-up for that new customer; any old task retains its original customer reference. Resetting appointment demonstrations never resets CRM contacts, campaigns, or tasks.

The appended task uses the existing `saltglow-studio-v1` workspace record and adds optional source/customer/appointment references and snapshot fields to that task only. Contacts, campaign data, older tasks, and other workspace properties are preserved. If the task cannot be saved, it is rolled back, the form stays open, and an error explains that no task was added. Existing appointments storage and preparation tracking are unaffected. All information must remain fictional. These are manual local-browser tasks: no message is sent, no automated follow-up is scheduled, and no server or team synchronization is added. Campaign results/attribution and website request submission/deployment remain separate, coordinated team work.

### Implementation and verification

Appointment-only files are `src/appointments-data.js` (original examples), `src/appointments-model.js` (dates, supported choices, validation, and safe rendering), `src/appointments-storage.js` (versioned storage and migration), `src/appointments-editor.js` (accessible form), `src/appointments.js` (schedule, controls, and navigation), and `src/appointments.css` (styling). `src/appointments-studio.js` supplies the narrow customer/task bridge, and `src/appointments-followup.js` supplies the linked task form. The small shared changes in `src/main.js` construct/pass that bridge, refresh the follow-up count, and append context only to appointment-created tasks; existing customer, campaign, and task functions remain in place. The appointment component adjusts its own main heading for the selected date.

`tests/appointments.spec.js` retains the status, preparation, date-boundary, reset-protection, navigation, and responsive checks. `tests/appointments-management.spec.js` adds date navigation, creation/editing/moving/removal, sorting, multi-date persistence, accessible validation, safe text rendering, date-specific resets, migration/fallback, CRM-storage protection, and mobile form coverage. `tests/appointments-integration.spec.js` verifies customer links, duplicate-name handling, renamed/missing customers, linked follow-up creation, completion/deletion, duplicate prevention, storage failure rollback, safe rendering, mobile forms, and preservation of teammates' data. Run `npm test` and `npm run build` at the root; separately run both commands in `salt-glow-website/` to verify the public website.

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
