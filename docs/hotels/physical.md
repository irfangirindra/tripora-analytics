# Hotels · Baseline design and review

## Plan and design review

Build a portable SQLite database with UTC ISO timestamps, local ISO dates, integer IDR and integer booleans. The physical contract is [schema.sql](../../schema.sql). Keep user and provider events at source grain. A separate diagnostics database holds visitor traits, decision exposures and intervention parameters. Never use its visitor IDs in customer metrics. Use SQLite constraints, chronological replay, independent SQL reconciliation, boundary fixtures, multiple seeds and paired incident runs before publishing the baseline.

Design review found three risks. A uniform catalog would make price sensitivity invisible. Shared stock requires one clock across visitors. Counting every trip as a session would miss post-purchase activity and resumed forms. Vary price floors by destination, order all actions globally and sessionize foreground activity including management visits. Initial reports cover January through March 2027 Jakarta time. Complete the tail through day 330, enough for the last draft, lead time, stay, review and settlement.

## Synthetic supply and timing assumptions

Use Yogyakarta, Jakarta, Bandung, Surabaya, Denpasar and Makassar. The last two use Asia/Makassar, the others Asia/Jakarta. Their nightly price floors in thousands of IDR are 255, 480, 330, 360, 625 and 300. Each city has three fictional properties (economy, comfort and premium, factors 1, 1.45 and 2.1). Standard and deluxe rooms hold two adults, with deluxe at 1.25 times standard. Offer one or two units per category per night through a small allotment. Flex includes breakfast at a 15% premium. Friday and Saturday nights cost 20% more. A daily synthetic price revision of 0–4% changes at UTC midnight. Round each base to the nearest thousand, add 10% tax and IDR 35,000 once. Reserve both plans from one room pool. Keep quote and booking nightly lines. Inventory snapshots retain consumed nights separately. Movements show holds and releases.

Use the [behavioral baseline](behavior.md) including its proposed numerical values. Distinguish the optional arrival peak from the baseline. Record terminal supplier responses and timeouts. Use 15:00 local or later for arrival and 11:00 for departure. Leave 1% of non-cancelled stays without a property report for reconciliation. No-show reports arrive at 06:00 the following day. Settle refunds after 1–72 hours, with a 5% first failure and a 24-hour retry. Send vouchers by email. For reminders choose push (40%), email (45%) or opt-out (15%). Assume 97% delivery, 60% opens and 35% clicks conditional on the preceding stage. Do not infer reviews from messages.

## Test plan

Exercise S01–S25 with isolated inputs against shared decision functions and inspect persisted rows independently. Verify exact UTC boundaries, unique identities, money and stock conservation, event continuity and mature cohort denominators. Repeat the baseline with the same seed, compare additional seeds and run each incident independently. Document revisions, actual counts and limits. The scope is the Hotels source tables. Warehouse modeling and an agent application remain later roadmap stages.
