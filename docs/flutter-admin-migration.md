# Flutter Admin Migration Notes

This document captures the admin-side changes to carry into the Flutter admin app. The Monday-availability and order-printing fixes are already in the current admin `main`; the announcement editor work is being prepared on a separate feature branch.

## Product Availability: Monday

- Include all seven values in the `DayOfWeek` model: `monday` through `sunday`.
- Include Monday in the product editor's available-day controls and labels.
- Persist selected values in the existing product field `availableDays` in the configured product collection.
- An absent or empty `availableDays` list means the product is available every day. A non-empty list is restrictive.
- “All days” must select all seven values. Editing availability must not silently change other product fields.
- No migration is required for existing product documents. Products with an explicit schedule that should include Monday need Monday selected and saved.

## Order Printing

The web admin prints the selected orders, or all currently displayed orders when none are selected. The printable content includes customer/contact details, pickup date and time, order status, line items, variants, total, and customer notes. Printing is read-only and must not mutate orders.

For Flutter, generate a print-ready document with the `printing` and `pdf` packages rather than reproducing the browser popup. Escape/render user-supplied strings as plain text; keep the print action available for selected orders and the current order list. Validate that selection, sorting/filter context, and long customer/product text print without clipping.

## Announcement Management

### Firestore contract

- Production collection: `announcements`.
- Test collection when test mode is enabled: `test-announcements`.
- `id` is the Firestore document ID and is not stored as a document field.
- `titleSv` (required, max 120 chars) and `messageSv` (required, max 800 chars).
- `title` and `message` are the optional English pair; provide both or leave both blank. Same character limits as Swedish.
- `image`, `imageAltSv`, `imageAlt`; image and descriptions are optional, but Swedish alt text is required when an image is set.
- `linkUrl`, `linkLabelSv`, `linkLabel`; link and labels are optional, but Swedish label is required when a link is set.
- `published` is boolean and defaults to false.
- `sortOrder` is a non-negative integer; lower values appear first.
- `startsAt` and `endsAt` are UTC ISO-8601 strings or empty. Start is inclusive; end is exclusive. Convert local date/time input to UTC before saving. Reject end times not later than start times.
- `theme` is optional: `midnight`, `flour`, or `olive`. Missing legacy values default to `midnight`.
- `headingFont` and `bodyFont` are optional: `display` or `body`. Missing values default to `display` for the heading and `body` for body copy.
- `updatedAt` is a Firestore server timestamp.

Validation is shared with the website. Only allow HTTPS URLs without embedded credentials or same-site paths that start with one `/`. Render announcement copy as text, not HTML. Keep Flutter validation behavior aligned with `lib/announcement-content.ts` in both repositories.

### Admin workflows

- List announcements ordered by `sortOrder`, showing draft, scheduled, expired, or published state.
- Create, edit, publish/unpublish, and delete with confirmation.
- Edit Swedish and English copy in separate language views; Swedish title and body are required.
- Set start/end schedule, display order, optional image, and optional button link.
- Upload JPEG, PNG, WebP, or GIF only; require non-empty files no larger than 5 MiB. Production Storage paths use `announcements/{uuid}.{extension}`. Test mode uses `test-announcements/{uuid}.{extension}`. Save the returned download URL in `image`.
- Provide three color swatches and independent heading/body typeface selectors. Show a live preview that updates immediately as the user edits.
- Preserve the existing publishing/auth authorization model; the visual controls are not an authorization boundary.

### Public website presentation

The Flutter admin creates the data; the website consumes `published == true`, applies schedule filtering, and sorts by `sortOrder`. With multiple active announcements it advances every seven seconds, supports previous/next and slide selection, pauses on hover/focus, and does not autoplay when reduced motion is requested.

On desktop, use a side-by-side image and copy layout. On mobile, use the image as a full-card background with a dark, palette-aware scrim and high-contrast copy over it. Fade the image in and soften its edge into the background; do not abruptly crop the photo at the text boundary. The three palettes pair background/accent/foreground colors to maintain text contrast. Use the existing display and body font families rather than downloading new fonts.

## Test Isolation

Local test mode uses the same Firebase project but separate Firestore collections: `test-products`, `test-orders`, and `test-announcements`. Announcement images use the `test-announcements/` Storage prefix. Never create test content in the production `announcements` collection. Test-mode collections alone do not isolate Firebase rules or Cloud Function triggers; verify those before enabling destructive test workflows.

## Current Web Implementation

- Admin UI: `components/AnnouncementsPanel.tsx`
- Admin Firestore and Storage operations: `lib/announcements.ts`
- Website carousel: `components/AnnouncementBanner.tsx`
- Mirrored contracts/validation: `types/index.ts` and `lib/announcement-content.ts` in both repositories
- Shared test coverage: website `tests/announcements.test.cjs`; admin `tests/urgent-fixes.test.cjs`
