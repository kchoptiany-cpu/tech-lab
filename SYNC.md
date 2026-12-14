# TECHLAB 3.8.18 — Synchronization & Reliability
- 3.8.14: authenticated account-scoped per-page localStorage outbox with recovery on login; no secrets stored in outbox. Private state is plaintext on local device; use trusted devices. Browser storage limits/eviction and abrupt process termination before a save remain limitations.
- 3.8.15: study checkpoints every 30 seconds; remote application deferred during active study or pending clock time. No reconstruction of historical missing time.
- 3.8.16: optimistic revision compare-and-swap remains. Three-way merge for independent groups; purchases, receipts, stock, inventory and projects are atomic; Academy data atomic; same-group conflicts require user intervention. Download individual backup or JSON bundle before choosing cloud. No silent overwrite.
- 3.8.17: profile sync status, server-confirmed timestamp, pending/offline/conflict state and queue export. Active app can queue offline changes, but cold offline login is not supported.
- 3.8.18: node --test tests/sync.mjs. Also run existing regression suites. Manual E2E on two logged-in devices: purchase receipt, stock issue, project status, quiz and timer, avatar, notes, offline edit/relaunch, simultaneous disjoint changes and same-group conflict, export and recover. Do not test by altering production records without consent.
- No database schema changes, no paid services.
