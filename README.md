# Ajjun Tex CRM

**Version 2.0 – working textile-industry CRM and order management demonstration**

Ajjun Tex CRM brings together a lead pipeline, customer directory, textile stock, sales orders, billing and reporting. It includes two distinct modes: a synthetic-data portfolio demo and an authenticated local server backed by SQLite.

## Download and run

- [Complete v2.0 source package](./Ajjun-Tex-CRM-v2-Source.zip) (includes React/TypeScript UI, Node server, tests, dependency lockfile and setup instructions).
- [Source changes against the original repository](./Ajjun-Tex-CRM-v2.patch) (unified Git patch).

Extract the complete source ZIP, read its README, then run:

```sh
cd project-bolt-sb1-t4vx6ome/project
npm ci
npm run dev
```

For the authenticated mode, follow the source package's README: build with `npm run build:secure`, create an administrator with a unique password, and run `npm start`. It binds to localhost; no default credentials exist. The original project directory in this repository is retained as the historical scaffold; use the v2 source package for the tested implementation.

## Features

- Lead pipeline: New, Qualified, Proposal, Won and Lost, estimated opportunity value, follow-up log, conversion to client.
- Customer and textile inventory management, SKU validation and low-stock monitoring.
- Sales orders with stock reservation, order progression and cancellation safeguards.
- Draft/issued/paid invoices with duplicate checks, computed totals, reporting and CSV export.
- Responsive dashboard, searchable records and activity history.

## Architecture & security

React 18 / TypeScript / Vite / React Router → same-origin Node HTTP API → local SQLite.

The authenticated build uses unique-salt scrypt password hashes, hashed random sessions, HttpOnly and SameSite cookies, expiry and revocation, strict server-side request validation, origin/CSRF checks, admin/staff/viewer authorization, login throttling, transaction and revision checks, and an administrator-only audit log. All operational writes execute validated server-side commands, rather than trusting client-provided application state. The static demonstration stores synthetic records locally and does not represent the authenticated mode.

## Verification

13 automated domain/security tests passed, including inventory and invoice transitions, lead conversion, forged/expired sessions, cross-origin and CSRF rejection, role restrictions, stale writes, persistence, audit access, account revocation and password rotation. TypeScript, lint, demo and secure builds passed. Browser tests exercised complete sales workflows and actual authenticated lead conversion, authorization UI, audit and logout.

This is a single-workspace portfolio implementation, not independently security audited or production certified. No real customer information, default credentials, paid services, payment gateway or regulatory/tax certification are included. Production deployment requires TLS, operational backup/restore, restricted host access, monitoring and security review.
