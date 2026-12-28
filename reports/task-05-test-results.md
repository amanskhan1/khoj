# Task 05 test results

## Local tests

`npm run test:investigation`: 16 tests passed, 0 failed. Tests use Node's built-in test runner and the real engine. Coverage includes invalid IDs/cycles, four end-to-end routes, unsupported links and presentations, serial and frame checks, witness limitation, distinct source checking, a wrong accusation, report selection, persistence through a memory adapter, a pending delegated command, mixed order, duplicate actions, event ordering, hint bounds, dependent deduction removal, linked notes, command phases and report-attempt persistence and case-content isolation. This is not the requested full 118-behavior suite; all unimplemented or unexecuted checks must not be inferred as passed.

| Executed route | Main actions | Selected proof and intentionally omitted material | Result |
|---|---|---|---|
| CCTV | Invoice, CCTV pickup capture, Kabir interview, Mohan photo, identity deduction, present, surrender, serial comparison | E04/E05/E06 plus E01/E11/E12 and pickup deduction; no confession or photographer | Solved, 70 |
| Interrogation | Invoice, dispute/message, original alibi, photo, contradiction and challenge, present evidence, admission, surrender, compare serial | E14/E07/E05 plus E01/E11/E12 and alibi deduction; no CCTV, photographer or jersey register | Solved, 80 |
| Physical | Invoice, office inspection/recovery, present device, photographer sequence, serial comparison | E15 plus E01/E11/E12; no CCTV, team photo, admission or jersey exchange | Solved, 70 |
| Witness/timeline | Invoice, Mahesh observation and limits, Kabir/Mohan/coach, alibi and two deductions, present reconstruction, surrender, compare serial | E03/E06/E13/E10/E07 plus E01/E11/E12 and two deductions; no CCTV, photographs, admission or message | Solved, 90 |
| Mixed order | Inspect bag and photographer sequence before obtaining invoice; then verify and report | E15 plus E01/E11/E12 | Solved (asserted; score not separately logged) |
| Wrong accusation | Review then deliberately confirm another person with only incomplete evidence | No identification proof | Case failed; ordinary insufficient correct report remains open |

The four valid routes each use the complaint's lack-of-permission statement, identify the accused through their selected proof, recover the phone and verify ownership. Different optional facts account for different scores. These are tests of the POC rules, not proof that every possible investigation order is correct.

The four existing local regression scripts also completed successfully: 16 outfit-mesh bone mappings, 20 finite retargeted model/clip combinations, 10 procedural clothing combinations and the character contract check. These are structural checks, not live 3D gameplay or visual tests.

## Browser and performance observations

In an earlier in-app browser session, case selection was visually inspected. The physical route was executed through the UI: invoice, office, bag inspection, photo sequence, explicit serial comparison and final report produced a solved result of 70/100. A browser reload restored the evidence and, separately, the solved result. Mobile viewport document-width checks did not show horizontal overflow at 360×800, 390×844, 412×915, 768×1024 and 1366×768 in that session; a 360-pixel solved-state screenshot was inspected. Those are browser emulations, not physical Android tests. Other routes, failed-case UI, all required screens and network requests were not all exercised in the browser. Requested 20 screenshot files were not saved; some screenshot capture attempts timed out. A later browser-control attempt was blocked by the browser URL security policy, so verification was not retried through alternative browser mechanisms.

The production build passed. The investigation-specific JS was 56.58 kB (16.29 kB gzip) and CSS 7.84 kB (2.56 kB gzip), excluding shared React/runtime chunks; the existing 3D bundle still produces Vite's large-chunk warning. Timings, memory stability, physical Android behavior and a full network audit were not measured. No new dependency or asset was downloaded.

During development, Vite relayed duplicate React root warnings after hot reload. The investigation entry was changed to reuse the existing hot-reload root; a post-fix browser confirmation is pending because browser control was blocked.
