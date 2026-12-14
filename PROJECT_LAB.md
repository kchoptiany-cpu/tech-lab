# TECH LAB 3.6.0 — Project Lab

- Strict start gate: a valid, complete BOM is required for start, resume of active projects, and initial issue/reservation. No override. Existing active projects are not reset.
- Status edits through dedicated project actions only; cancelled projects stay separate. Completion requires an active project, finished checklist and settled reservations.
- Project checklist, technical documentation (version, instructions, code, measurements), stock movement history. Existing wires, photos and links retained. New fields stored in existing synchronized project records; no database migration or paid API.
- Local state validation and existing optimistic cloud revision checks remain; cross-device concurrency is not a transactional inventory system.
- Tests: `node --test tests/projects.mjs`. Browser and live authenticated smoke tests remain necessary.
- Rollback: restore index.html, projects.css and sw.js from prior commit; previous JS retained. Export data before rollback if new fields matter.
