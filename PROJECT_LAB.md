# TECH LAB 3.6.0 — Project Lab

- Strict start gate: a valid, complete BOM is required for start, resume of active projects, and initial issue/reservation. No override. Existing active projects are not reset.
- Status edits through dedicated project actions only; cancelled projects stay separate. Completion requires an active project, finished checklist and settled reservations.
- Project checklist, technical documentation (version, instructions, code, measurements), stock movement history. Existing wires, photos and links retained. New fields stored in existing synchronized project records; no database migration or paid API.
- Local state validation and existing optimistic cloud revision checks remain; cross-device concurrency is not a transactional inventory system.
- Tests: `node --test tests/projects.mjs`. Browser and live authenticated smoke tests remain necessary.
- Rollback: restore index.html, projects.css and sw.js from prior commit; previous JS retained. Export data before rollback if new fields matter.

## 3.6.1–3.6.4 — curated prototype content
- 21 pre-existing project IDs: educational scope, estimated hours, difficulty, prerequisites, learning links, functional block diagrams, wiring notes, acceptance criteria, checklist and initial BOM suggestions.
- First startup fills only blank project fields for planned/cancelled records; no existing description, documentation, checklist, BOM or status is replaced. Never changes purchases, stock receipt flags or moves. No automatic purchase creation. Existing active/done records remain unchanged; templates are visible by ID.
- Catalogue IDs are resolved against the current edited catalogue at runtime; units follow packOf. Quantities are per prototype, not cumulative purchases; packs and reusable modules can be returned. Price is an estimate based on catalogue data, not a quotation.
- Advanced or unmatched plans require explicit review with links to BOM, note and BOM signature. An unreviewed plan cannot start through the standard project start gate, even with full stock. Changing BOM composition/quantity invalidates the approval. Review is a user confirmation, not automated electrical certification.
- Block diagrams and wiring notes are not PCB or validated wiring diagrams. Three Arduino starter sketches require board pinout and compilation; other code is pseudocode/not yet required. No claim of bench validation.
- Existing sync mechanism persists seeded content through normal session; no direct database write or schema migration.

## 3.6.5 — Academy bridge
All 21 plans have explicit references to real curriculum IDs. Separate theory/practice readiness based on saved lesson status, next lesson suggestions and bidirectional navigation. Optional selected-project context for manual Gemini prompts, bounded to 1600 characters; no automatic API calls, account IDs, raw notes or code. User supplies measurements/errors in question. Evidence requires a checked project step, linked lesson, explicit confirmation and concrete report; never downgrades a higher competence status. No academic gate on project start, no schema migration.

## 3.7.0 — Engineering Toolkit
12 local calculators; catalogue/stock-linked component library with editable notes; eight reference cards linked to Academy. No automatic purchases, API calls or database migration. Calculator inputs are local session data; component notes use existing state synchronization. Datasheet references are illustrative and must be checked against actual hardware. Calculations are educational estimates, not installation certification.

## 3.7.1 — Calculator audit
Fixed five-band resistor mode, exact safe-integer formatting for large IPv4 host counts, strict decimal parsing, non-finite results, zero-load PoE ports and invalid negative receiver voltage model. Added dynamic Ohm labels, hidden unused resistor band, current/power units, results section, reset and mobile input layout. All formulas retain educational limits. No database changes.

## 3.7.3 — Interactive Toolkit
Live calculations, paired sliders and exact inputs, presets, identical-element quick modes, balanced series-parallel loudspeaker branches, grouped 100 V taps, individual PoE port loads, resistor band visualization and simplified circuit diagrams. Advanced lists remain supported. Slider ranges are convenience only; validation remains in the audited calculation engine. No database or AI changes.

## 3.7.4 — 100 V line calculator
Default single group; per-group count slider 1–500 (500 total), tap power 1–100 W in exact 0.5 W increments in quick mode, live group subtotal and nominal line current. Advanced arbitrary tap list retained. 100 V default; 70.7 V remains optional. Skill Tree removed from planned roadmap at owner request.

## 3.8.1 — Unified Design foundation
Learning-first responsive dashboard, nine existing module tiles and account settings; prior project and shopping overview retained in collapsible panel. Shared visual tokens and scoped styling; no feature removal or state schema changes. See UNIFIED_DESIGN.md.

## 3.8.6 — Unified Design consolidated release
Stages 3.8.2–3.8.5 delivered in a single release: module headers and live counters, record status chips, purchase status, inventory summary, Academy sector cards, Toolkit icons/results and shared forms/settings. Existing data and event paths retained. 3.8.6 regression tested in simulated DOM; actual browser/owner visual acceptance remains pending.

## 3.8.9 — Expanded toolkit, references, diagnostics
22 new calculators (34 total), category/search navigation, seven reference cards with local diagrams, six diagnostic checklists with session state and explicit save to existing knowledge records. Existing database schema and AI integration unchanged. Pinout cards are generic signal references, not verified board-specific pinouts. Diagrams are educational.

## 3.8.10 — Profile identity
OWNER label and full name separated from email. Optional 192×192 JPEG avatar generated locally, persisted in existing private revision-protected lab state, with removal and topbar preview. No original photo or new public storage; previous private revision backups may retain earlier avatars until rotated. No auth role or policy change.

## 3.8.12 — Mobile header repair
Fixed-size grid controls, permanent TECH LAB brand, secondary section title, square 40 px mobile avatar with object-fit cover, synchronization success moved out of visual header while warnings remain visible and profile retains status. Existing navigation, quick add and profile handlers preserved. No state changes.
