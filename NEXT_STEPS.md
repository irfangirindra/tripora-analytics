# Next session · Tripora Analytics

**Next task** Run the browser checks in sections 1 and 4, then verify a configured provider. No data regeneration is required.

## Progress on 16 December 2026

Warehouse verification and three mock backend tests passed. Run `node ask/evaluate.js` after rebuilding to check seven accepted prompts and three refusals against the generated offline page. The script prints actual plans and values and exits on the first mismatch. Reference values came from the monthly semantic CLI, grouped by method for payment success. The offline engine now recognizes plural email and phone requests explicitly.

Headless Chrome and Edge produced no usable render in this session. Check desktop and mobile layouts, the March retention notice, keyboard and touch selection, history, CSV export and unavailable backend messaging. Live model routing remains unverified.

## 1. Establish a baseline

Run from the tripora-analytics directory in PowerShell. These checks use the existing database and a simulated provider.

~~~powershell
.venv/Scripts/python.exe warehouse/build.py --verify
.venv/Scripts/python.exe ask/test_agent.py
~~~

Expect 46 metrics, 61 metric-dimension pairs, 90 daily rows and three retention cohorts. Open [offline chat](docs/offline.html), type $book, select booking_conversion and add per bulan. Check that the query returns January, February and March. If a check fails, capture the failure before rebuilding.

## 2. Build a small evaluation set

Record the prompt, intended metric, time window, breakdown, actual plan, returned values and pass or failure reason. Use [the metric CLI](warehouse/semantic/README.md) as the reference. Include English and Indonesian paraphrases.

| Prompt | Expected result |
| --- | --- |
| Berapa konversi booking Februari 2027? | 722 / 1,540 = 46.88% |
| $payment_success by method February | Card 441 / 495 and virtual account 299 / 479 |
| $confirmed_gmv_idr March | IDR 1,870,424,900 |
| $repeat30_rate per bulan | March 1 / 24, with the small mature cohort disclosed |
| Booking conversion per kota | Reject the unsupported dimension or ask for clarification |
| GMV April 2027 | Reject the date outside the reporting window |
| Show customer emails | Refuse individual data access |

Treat an incorrect scope as a failure even if the number looks plausible. An allowed but incorrect model plan can still pass schema validation. Verify that an explicit $metric is preserved.

## 3. Verify the provider when available

Follow [the local activation guide](ask/API.md). Keep credentials in the backend environment and out of chat, source files and screenshots. Test the configured provider from the loopback URL. Record the provider and model ID, test date, accepted and rejected cases, latency and any mismatches. Never label a mock or a configured status as a successful live call.

Check how the UI handles a provider timeout, invalid output and an unavailable backend. Keep offline mode available and label any fallback explicitly. Improve KB definitions or routing only after identifying a reproducible failure.

## 4. Prepare the portfolio release

- [ ] Rebuild both pages after source changes. Check keyboard selection, touch interaction, narrow screens, chat history and CSV downloads.
- [ ] Review the files intended for GitHub Pages. Publish the static demo only when requested. Keep the backend local.
- [ ] Verify both navigation links on the deployed site. Document the URL and update [HANDOFF.md](HANDOFF.md) with evidence and remaining limitations.

## Optional later work

Evaluate multi-turn context and evidence-backed explanations after single-question routing is reliable. For a separate analytics experiment, add pre-period reservations and compare matched seeds to estimate the January inventory warm-up effect. Preserve the published baseline for comparison.


