# TECH LAB 3.8.28 – Final Beta

Scope freeze: user acceptance testing. No schema migration or paid API.

1. Sign in with existing account and 2FA on iPhone and desktop; confirm 3.8.28 BETA.
2. Export a backup from Settings before write tests.
3. Open all Home tiles; check mobile layout and navigation.
4. Check shopping filters and one monitoring request. Do not mark planned purchases as received for testing.
5. Academy: record a real study session, confirm weekly total, quiz review and project coverage.
6. Network: add a clearly named TEST device without secrets, edit it and assign a port; verify on other device after confirmed sync; delete test device and port plan.
7. Printing: use actual received filament only. Do not log fictional consumption in production.
8. Check synchronization status, backup, logout/login and PWA reload. Export local queue before resolving conflicts.

Run automated checks: node tests/beta-3.8.28.cjs. Browser UAT still required. Network is documentation only; energy costs estimated; no offline login.
