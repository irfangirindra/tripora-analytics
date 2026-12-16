# Hotels EDA · Findings and evidence

The January–March 2027 synthetic baseline shows a widening gap between search and checkout. Confirmations per successful search fell from 17.66% to 13.00%, while confirmations per rendered journey declined from 51.80% to 49.49%. The search denominator captures the growing number of unsuccessful matches. Daily GMV still reached its highest monthly average in March as booking values increased.

| Analysis | Main question |
| --- | --- |
| [01 · Metric trends](README.md) | Which metrics moved, and how are the cohorts defined? |
| [02 · Inventory](02-inventory.md) | Could a single room type cover the entire stay? |
| [03 · Funnel](03-funnel.md) | What changes when the denominator starts at search? |
| [04 · Payments](04-payment.md) | How much of the February dip tracks method mix? |
| [05 · Customers](05-customers.md) | How do order-level and profile-level segments differ? |
| [06 · Retention](06-retention.md) | Who had a full opportunity to purchase again? |
| [07 · Value and cash](07-value.md) | How do cancellations and refund timing reconcile? |

## Reproduce

Use the [Python setup](README.md) and run from the project root. Each report links to its supporting CSVs. The notes interpret one published seed. Refresh the narrative after any source changes.

~~~powershell
.venv/Scripts/python.exe eda/explore.py
.venv/Scripts/python.exe eda/investigate.py
.venv/Scripts/python.exe eda/test_metrics.py
.venv/Scripts/python.exe eda/test_evidence.py
~~~

[Investigation code](investigate.py) reads the source in read-only mode. Temporary views exist only during the connection. It checks search-time stock against each observed result, verifies funnel and payment totals and reconciles cohorts and lifetime cash. The diagnostics database is excluded.

The strongest follow-up experiment would add a pre-period of shopping and reservations, then compare the same reporting dates across matched seeds. This would help separate calendar warm-up from persistent shortages. A second experiment could vary virtual account verification delays while holding the payment deadline fixed. These proposals are outside the descriptive baseline.

[Stakeholder report](REPORT.md) · Regenerate its figures with `.venv/Scripts/python.exe eda/figures.py`.
