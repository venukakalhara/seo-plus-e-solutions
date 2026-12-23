# Software store and admin

The store accepts website order requests, with optional WhatsApp assistance. Products are empty initially: add actual subscription names, descriptions, durations and LKR prices in the admin. No unverified brands, prices or subscription offers are published.

## Start

Use Node **22.18 or newer**. Local SQLite needs `node:sqlite` and a persistent, writable disk. Vercel uses the hosted database setup below.

```powershell
npm run admin:setup
npm run build
npm start
```

The setup command asks for a password without displaying it. Use at least 12 characters. Visit `http://localhost:3000/admin` and sign in. Re-running setup resets the password and revokes all existing sessions.

- `/store`: searchable catalogue with categories, availability filter, prices and subscription durations.
- `/admin`: password-protected product, order, blog and project management.
- Products: edit both languages, price, availability and publication status. Unpublish to remove an offer from the public store without losing order history.
- Enquiries: submitted contact forms appear in the private Enquiries tab. Reply using the customer email; automatic email notifications are not configured.
- Orders: website requests appear automatically; you can also manually record agreed WhatsApp orders. Track pending, confirmed, completed and cancelled. Prices and duration are snapshotted; later product changes do not alter an existing order unless you select another product.
- Blog/projects: add English and Sinhala titles, summaries and plain-text body content. Drafts stay private. Published entries appear on the relevant page and have their own `/updates/<id>` page.
- Existing editorial articles remain in source. New admin-managed content appears above them. Portfolio concept placeholders disappear when an actual project is published.

Clicking a WhatsApp link opens a prepared enquiry. Customers still review and send it in WhatsApp. These messages do **not** automatically create admin orders, reserve stock, charge payments or activate subscriptions. Availability is controlled manually, as requested. There is no license-key vault, payment gateway or automatic renewal engine.

## Storage and hosting

SQLite data defaults to `data/seo-plus.sqlite`. The folder is excluded from Git and must never be moved into `public/`. Set `SEO_DATA_DIR` to an absolute directory on the hosting server's persistent disk to use a different location. Keep this same value for setup and the running application.

For Vercel, configure the hosted Turso libSQL connection described below. For local SQLite, use a Node server with persistent disk. Multiple unrelated machines do not share a local SQLite file.

### `/var/task/data` deployment error

`/var/task` is the deployed function bundle, not persistent writable storage. The app now detects Vercel/Lambda execution before creating a local database. Database-backed pages show a temporary-unavailability notice and APIs return HTTP 503 instead of exposing filesystem errors or reporting unsaved submissions as successful. Static marketing pages remain available. With cloud credentials configured, the application uses the hosted database instead of this fallback.

To restore catalogue/admin/enquiry/order functionality, configure the Turso connection below, or deploy on a persistent Node host with `SEO_DATA_DIR` pointing to its mounted disk. Setting this variable to `/tmp` on Vercel will not solve persistence and is deliberately not supported. Existing local records are not automatically uploaded to hosting. Redeploy the changed code for the error handling to take effect.

Back up the database securely, including customer order data. Stop the application before taking a simple filesystem copy (SQLite WAL files can contain recent changes while the server is running). Restore only with the application stopped.

Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS origin. Admin sessions use HTTP-only SameSite cookies, expire after 8 hours and are stored as token hashes. Login attempts are limited to 10 within 15 minutes for the single admin account. Customer contact details and internal notes are only returned by authenticated routes. The public tracking endpoint accepts a random private code and returns only order status, product, quantity, total and update time. Use HTTPS for production.

Public enquiry and order forms store the submitted contact details in the private database. Tracking codes are shown once after submission; only their hashes are stored. Customers should save their code. The code does not authorize payment or activation.

## Language and launch

English routes use `/services`, `/contact`, etc.; Sinhala uses `/si/services`, `/si/contact`, etc. Language selection is URL-based and rendered on the server, including metadata. Switching languages performs a full navigation so the document language and shared layout update together.

Run `npm run check:launch` before deployment. Until the production URL is configured, the site deliberately remains noindex. Set the production HTTPS origin and either Turso credentials or a local persistent storage directory, then rebuild. Payment processing remains unconfigured until a provider and merchant account are supplied.

SETUP.md records that the owner confirmed the homepage counts; those figures are preserved. Publish real project details and customer-approved results via the admin to substantiate them. No testimonials or delivery guarantees have been invented. Service scopes are proposals, with final costs and milestones agreed per project.

## Email later

Set `NEXT_PUBLIC_CONTACT_EMAIL` when the business email is ready; it enables the contact email link. Automatic email copies need a server-side delivery provider and verified sending domain; they are not enabled by merely setting an address.

## Verification

```powershell
npm run build
npm run test:integration
```

The integration test starts a production server on a free port using a separate temporary SQLite database. It checks login/session protection, draft privacy, product changes, sold-out behaviour, WhatsApp links, saved orders, historical prices and content publishing. It never sends a WhatsApp message.

## Vercel + Turso libSQL setup

1. Create a Turso account and a **libSQL** database (not the newer Turso engine). Using the Turso CLI, `turso db create seo-plus` creates libSQL; do not add `--tursodb`. See https://docs.turso.tech/quickstart.
2. Obtain the database URL and a database read/write auth token through your Turso dashboard or CLI. Keep the token private.
3. In Vercel project Settings > Environment Variables, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for the intended deployment environment. Never prefix them with `NEXT_PUBLIC_`. Set `NEXT_PUBLIC_SITE_URL` to your actual deployed HTTPS origin. A custom domain is not required; the actual Vercel production URL works.
4. Redeploy this updated code. Tables are initialized automatically. Cloud mode never creates `/var/task/data` or a `/tmp` database. Missing, partial or rejected cloud credentials never silently fall back to a local database.
5. Put the same two private variables in your ignored local `.env.local` and run `npm run admin:setup` locally. It prompts for the password and writes a salted password hash to the cloud database. This also revokes previous admin sessions. Do not set a plaintext admin password in public environment variables or commit `.env.local`.
6. Sign in at your deployed `/admin` and add products/content. Submit a test enquiry and check the Enquiries tab. Existing local SQLite records are not uploaded automatically; keep your local database backup until any separate migration is verified.

Use a separate database/token for Preview deployments so testing cannot alter production records. Runtime SQL uses bound parameters and the HTTP-only SDK import. Order creation and its private tracking token are written in one transaction. Cloud execution has been checked with a mocked SDK; a live database check still requires your account credentials.

Reference: https://docs.turso.tech/integrations/vercel


## Follow up on enquiries

Open **Enquiries** in the admin dashboard. The number on the tab counts new requests.
Search by name, phone, email, reference, service, message or private note. The status
filters show counts for the current search. Older records start under **New**.

Select **Review** to see the full original enquiry. Choose **New**, **Contacted**,
**Quote sent** or **Closed** and save any internal notes. Saving does not notify the
customer. Use the email or phone link to contact them separately. Keep credentials
and payment details out of notes.

If another admin saves the same enquiry first, copy your pending notes, cancel the
edit, refresh the records and review the current version before saving again.

## Overview reports

The dashboard opens on the last 30 Sri Lankan calendar days including today.
Select 7, 30 or 90 days to compare with the immediately preceding period.
Counts use the date received and the latest order status. An order placed last
month and completed today counts toward its original date. The value uses
the saved unit price times quantity for completed orders only. It does not
measure cash received. Click any metric or order status to inspect its records.

The chart groups activity into 1, 3 or 9 days depending on the period.
Select a group for the exact dates and counts. **Export CSV** downloads daily
totals without customer details. **Needs attention** and **Catalogue & content**
cover all dates. Use **Refresh** to load the latest records.

## Billing and PDF files

In **Admin → Billing**, choose **New quotation** or **New invoice**. Start with a
website enquiry, a non-cancelled order or a blank form. Order prices come from
the saved order. For enquiries, supply your own rates. Set the issue and expiry
or payment date, review the items and discount, then choose **Save & preview**.
Amounts are LKR with two decimal places. Only customer-facing terms belong
in the notes field. Internal follow-up notes are never copied into a document.

Use **Print / Save PDF** and choose Save as PDF in the browser. Use A4 paper
and turn off browser headers and footers. The current admin language sets the
document labels. The original entered text is preserved. Use **Convert to
invoice** on a quotation to create a separate invoice with its own number and
payment date. Saving does not take payment, send email or change an order.
Saved documents are permanent snapshots. Search by customer, document ID or
source reference to reopen them.

## Admin email alerts

**Admin → Alerts** lists new enquiries, pending orders and upcoming or overdue
renewals even when email is disabled. Use **Subscriptions** to manage dates for confirmed or completed orders.
An order without a subscription can also use the optional expiry field in Orders. The scheduled
job begins checking seven Sri Lankan calendar days before expiry. Update the
date after renewal. Clearing it or cancelling the order removes an unsent reminder.
Overdue items stay on the dashboard. Each order and expiry date has one email job.

Configure server-only environment variables from .env.example. Keep keys out of
client code and Git. Set RESEND_API_KEY, NOTIFY_FROM (verified sender) and
NOTIFY_TO (one admin inbox). Set NEXT_PUBLIC_SITE_URL to the deployed HTTPS
origin for the dashboard link. Set CRON_SECRET to a private random token.
Restart or redeploy after configuration. The sender uses the
[Resend email API](https://resend.com/docs/api-reference/emails/send-email).

New website orders and enquiries queue an admin email with the reference,
without customer details or the tracking code. Delivery is attempted after
the website response. Jobs queued while disabled can be delivered after
configuration. The Alerts panel shows pending jobs, retries and the last
provider acceptance. Acceptance does not confirm inbox delivery.

The Vercel schedule in vercel.json requests /api/cron/notifications daily
at 03:00 UTC. On other hosts schedule a GET to that route with an
Authorization header containing Bearer followed by a space and CRON_SECRET.
The endpoint processes up to ten pending jobs per call. Schedule more frequent
runs on higher volume sites. Failures retry on a later eligible run.
Check the scheduler logs and Alerts panel after deployment.

Local verification uses npm run test:integration and
node --experimental-strip-types scripts/test-notifications.mjs.
No live email provider is needed for either test.


## Subscription management

1. Confirm a customer order in **Orders** or record one manually with a product
   and contact details. Confirmed and completed orders appear in **Subscriptions**.
2. Open the record and choose **Start subscription**. Verify the start date,
   inclusive expiry and full period price across all seats. Existing order
   expiry dates are suggested, not inferred from the plan name.
3. Mark **Payment received in full** only after checking the payment. Set the
   actual receipt date. **Payments received** sums full payments by receipt
   month in LKR. It includes payments retained on cancelled orders. Partial
   settlements and refunds are not tracked. This total is separate from order
   value on Overview. Correct the payment date or clear an incorrect entry
   with **Update payment** on the corresponding history row.
4. **Renew** adds a non-overlapping period. The previous price is suggested.
   Check it before saving. Use **Edit latest period** to correct that period.
   The latest expiry controls reminders. Changing an order's product or seat
   count after activation requires a separate order. Cancel in Orders to stop
   future reminders without erasing history.
5. Open **Alerts** to view upcoming or overdue subscriptions. **Draft WhatsApp
   reminder** opens a prefilled message for a valid number. Check the recipient
   and send it yourself. Use an international prefix outside Sri Lanka.
6. In **Billing**, select the specific subscription period to prefill an invoice.
   A saved invoice is independent of payment status and does not record a sale twice.

The active count excludes expiring, expired, scheduled and cancelled records.
Expiring soon includes today through seven calendar days ahead in Sri Lanka.
The unpaid filter checks all periods. Refresh the view to update the date and data.
