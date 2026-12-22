# Ajjun Tex: operational design contract

## Design brief
A small textile business uses this CRM throughout the day to turn enquiries into customers, fulfil orders, watch stock and collect unpaid invoices. Its operator scans a queue, opens a record, makes a decision, and returns to the queue. Treat the app as a workbench, not a promotional website.

**Design direction:** a restrained textile-office ledger: a light warm-neutral canvas, a narrow ink-green navigation rail, crisp rules, tabular financial data, and compact, readable record lists. Preserve Ajjun's name and existing workflows, use a muted green for selection and primary actions only, and reserve amber/red for real exceptions. No generic greeting, numbered labels, decorative status dots, multiple copies of one view, inflated KPI cards, glass, gradients, or decorative animation loops.

**Interaction:** a concise action queue first; date and attention context only where useful. Real, linked tasks are more valuable than charts without a decision. Financial totals in an aligned summary strip. Dense tables with a stacked record pattern on phones (controls remain touch-sized). Lead list and board are alternatives sharing filters; both represent the same source. One obvious primary button per route; record search (Ctrl/Command+K, Escape closes) is keyboard-accessible and operates entirely on loaded workspace data. Preserve explicit errors, accessibility labels, warnings, auth and role boundaries.

**Performance:** retain React, Router and existing icons. No new runtime dependencies, external fonts, media, animation or chart libraries. Short purposeful motion uses native CSS and IntersectionObserver. Load the demo command validator only upon the first local mutation. The secure build uses the same-origin API and never relies on a browser-stored business database. Test on identical fixtures, viewport and neutral starting state. Report transfer bytes, DOM/scroll height and local timings separately; don't equate local timings with production speeds.

## Open-reference review
Read source guidance locally, pinned at:
- [Impeccable](https://github.com/pbakaus/impeccable), 55f7edd, Apache-2.0: product **Operate** mode, earned familiarity, compact scale, contrast, states and restrained motion.
- [No Slop UI](https://github.com/LeoStehlik/no-slop-ui), 2f72bec: start with the operator's decision, preserve current function, real rows, clear controls, mobile and keyboard checks.
- [Unslop UI](https://github.com/felipebasurto/unslop-ui), b3338b7, MIT: remove redundant eyebrows, decorative numbering, overexplaining and visual ornament; keep actual warnings, labels and error cues.
- [Dashboard Skill](https://github.com/mridulthareja/dashboard-skill), c626473: domain-first hierarchy, low visual intensity, compact records, semantic tokens and measured QA.

The references were used as design reading, not installed as agent instructions, dependencies or executable scripts. No third-party interface code was copied. This contract is transferable to future CRM/admin work in any coding tool.

## v2.2 — motion and record context

- [Motion repository](https://github.com/motiondivision/motion), [transition guidance](https://motion.dev/docs/react-transitions) and [accessibility guidance](https://motion.dev/docs/react-accessibility): keep timing consistent; animate actual state transitions, with reduced-motion support. Adapted with native CSS rather than adding a runtime package.
- [FormKit AutoAnimate](https://github.com/formkit/auto-animate), [official examples](https://auto-animate.formkit.com/): react to genuine DOM changes, not a decorative loop. Do not animate every cell on each keystroke. Keep transformations short and avoid relayout.
- [Twenty public product demo](https://twenty.com/product) and [open repository](https://github.com/twentyhq/twenty): record associations and a single workspace of related activities. [Zoho CRM workqueue](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/workqueue/articles/workqueue) and [module views](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/module-views): prioritize follow-ups and provide alternate views. [HubSpot record layout](https://knowledge.hubspot.com/records/work-with-records) and [activity timeline](https://knowledge.hubspot.com/records/filter-activities-on-a-record-timeline): group properties, related records and searchable history in the record context.
- Implementation: route-scoped heading and description entrance, in-viewport section reveals, animated dialog/tab/board entry, subtle press feedback and collection-bar reveal. All finite, mostly opacity/transform, no scroll hijack or looping animation. No wait on animation completion for navigation or writes; reduced motion and print disable the effects.
- Customer workspace: directory and global search open the company record rather than the edit form. Related orders, invoices, converted leads and actual lead-history events; computed outstanding and collected amounts; searchable/filterable record activity. Document entries use document date and show current status, not fabricated transition history. New order/invoice links preselect that client; actions remain server-authorized. Lead follow-up filters include upcoming and unscheduled open leads. No external email, calendar, or CRM sync claimed.
- Inspiration from public documentation and source repository descriptions only; no third-party interface copied, no dependency additions, no security or schema migration.
