# Ajjun Tex CRM

A portfolio-ready industry-management **demo** for a textile business: keep customer records, manage yarn and fabric inventory, confirm sales orders, issue invoices, and see receivables in one workspace.

## Run locally

Node.js 24 and npm are recommended for both modes. Clone the repository and run these commands from the repository root.

```bash
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Build with `npm run build` and preview with `npm run preview`. The application uses hash-based routes for compatibility with static hosting.

## Demonstrate the workflow

1. Create or edit a client and an inventory item (name, SKU, unit, rate, stock, reorder level).
2. Create a sales order with multiple items, quantity, price and tax. Save it as a draft; edit if necessary.
3. Confirm the order to reserve stock. Insufficient stock is rejected, including repeated lines for the same product.
4. Move the order through processing to delivered. Cancellation of a reserved order releases stock; invoiced orders cannot be cancelled while an invoice remains active.
5. Create a draft invoice from a confirmed order (duplicate invoicing is prevented), issue it, and record payment. Alternatively create a standalone draft invoice.
6. View computed invoices, paid amounts, receivables, overdue balances and low stock. Export invoices as CSV and the demo state as JSON.

The app ships with explicitly synthetic textile data. Records persist within the current browser using local storage. Settings can reset the demo after confirmation.

## Project structure

```text
ajjun/
├── src/          # React application and domain logic
├── server/       # Authenticated SQLite service and account CLI
├── tests/        # Domain, security and browser regression tests
├── package.json  # Local development/build commands
├── README.md
├── DESIGN.md
└── UX-RESULTS.md
```

## Architecture

- React 18, TypeScript, Vite and React Router.
- `src/domain.ts`: typed domain data, validation, money calculations, state transitions, sample fixtures and exports.
- `src/App.tsx`: accessible routed management screens and a persistent local workspace.
- `src/crm.css`: responsive CRM layout.
- The original scaffold and earlier release archives remain in Git history; the current repository is a single working source tree.

## Domain regression tests

```bash
node --experimental-strip-types --test tests/domain.test.mjs
```

Run with Node 22.18+ or Node 24. Tests cover invalid input, duplicate master data, draft and stock behavior, order-to-invoice conversion, payment transitions, deletion safeguards and CSV exports.

## Important limitations

The static preview is a single-browser demonstration, not a production accounting system or certified tax invoice tool. Use synthetic data in that preview. Version 2 additionally includes an authenticated SQLite-backed server mode; production use requires deployment hardening, testing, legal/tax review and secure operations. No real customer data, payment processing, messaging or external API credentials are included.

## Version 2 — customer relationship management

- Lead pipeline with New, Qualified, Proposal, Won and Lost stages.
- Estimated opportunity values, owner/source fields and follow-up dates.
- Due follow-up dashboard, filterable pipeline, lead-specific activity notes and won-to-client conversion with duplicate prevention.
- Separate static demo and authenticated server builds. The public-facing review must always be described as synthetic demo data.

## Authenticated server mode (local)

Requires Node.js 24 with built-in SQLite and npm. No cloud subscription, default accounts or hard-coded secrets.

```bash
npm ci
npm run build:secure
# Bash: prompt without echo; the environment variable is temporary.
read -rs -p "New administrator password: " CRM_NEW_PASSWORD; echo
export CRM_NEW_PASSWORD
npm run user:add -- admin admin
unset CRM_NEW_PASSWORD
npm start
```

Open http://127.0.0.1:8780. Use a strong, unique password of 12–128 characters. Add staff/viewer accounts with the same command, using a different username and role. On Windows set the transient secret with a secure PowerShell prompt, convert it only for the child process environment and clear it immediately; do not place passwords in command history or files.

**Security implemented:** scrypt N=131072 password hashing and unique salts, hashed random session tokens, HttpOnly/SameSite=Strict cookies, eight-hour maximum and 30-minute inactivity expiry, origin and per-session CSRF validation, login throttling and bounded password hashing, strict runtime action schemas, server-only state transitions, optimistic revision checks plus SQLite transactions, admin/staff/viewer role enforcement, administrator-only audit log, security headers, no CORS and localhost-only binding. The authenticated build never uses browser storage for business records. The static portfolio demo is deliberately separate and must not receive real customer information.

**Scope:** a single business workspace; not multi-tenant and not independently security audited. Staff may modify operational records; viewers can only read; only admins may delete master records or change company identity. Account creation currently uses the local CLI. The SQLite database resides at `data/ajjun.sqlite` by default (ignored by Git), permissions are restricted on Unix. Use encrypted disk/backup storage, restricted host access, TLS reverse proxy with exact trusted `CRM_ORIGIN=https://your-host`, host header preservation, external rate limiting and a tested restore before business use. Local HTTP intentionally does not set the Secure cookie flag; HTTPS mode does. No real billing, payment gateway, email/SMS delivery, MFA or legal/tax-compliant invoice integration is claimed.

```bash
npm test
npm run test:security
npm run typecheck
npm run lint
npm run build
npm run build:secure
```

The security suite uses random synthetic credentials and an isolated temporary SQLite database. It tests login, cookie flags, unauthenticated requests, forged cookies, CSRF and origin rejection, role restrictions, invalid requests, duplicate/stale writes, audit access, session expiry/logout, throttling, and durable storage. For a real deployment, additionally test HTTPS proxy behavior, operational backups and restore, account revocation, dependency updates and independent penetration review.

Administrators with local host access can revoke accounts with `npm run user:manage -- disable username` or rotate passwords using the temporary password environment variable and `npm run user:manage -- rotate username`. Both terminate existing sessions; disabling the last active administrator is prevented.

## Version 2.1 – workbench UI refinement

The CRM now prioritizes daily work: an actionable overdue/follow-up/stock queue, compact receivables summary, keyboard record search, grouped navigation, list/board switching with shared filters and phone-readable record rows. See [DESIGN.md](DESIGN.md) for the source-based design contract and [UX-RESULTS.md](UX-RESULTS.md) for measured QA. Existing server authorization, validation, audit and data workflows remain intact.

## Version 2.2 – animated record workspace
Page changes, headings, visible workbench sections, search and view switches have short motion with an operating-system reduced-motion fallback. The client profile shows related documents, opportunities, searchable activity and exact balances, with client-prefilled order/invoice creation. Follow-up views include upcoming and unscheduled leads. See [DESIGN.md](DESIGN.md) and [UX-RESULTS.md](UX-RESULTS.md). The review Site continues to use synthetic browser-local demo data; authenticated SQLite mode remains separate.
