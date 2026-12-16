# Ask Tripora · Offline prompt-to-data

Open [Ask-Tripora.html](../Ask-Tripora.html) in a browser. The file contains its own scripts and aggregate snapshot. No server, account, model download, network connection or API key is required. Ask in English or Indonesian. The interface and interpretation notes are in English.

## Example questions

- Berapa konversi booking Februari 2027?
- Payment success per metode pembayaran per bulan
- Berapa GMV Maret?
- Zero result rate Bandung per minggu
- Kenapa booking conversion turun di Februari?
- Retensi 30 hari per bulan

Select a metric from the catalog to discover its name. The result shows the interpreted period and grouping, pooled components, value and interpretation. Download CSV exports the displayed rows. Fractions appear as percentages on screen and decimal fractions in the export. Weekly labels are Monday start dates, even for partial weeks. Bars show relative magnitudes within a result.

## Knowledge and constraints

The [metric catalog](../warehouse/semantic/metrics.yml) supplies definitions, grains, exclusions and dimensions. The [business rules](../docs/hotels/rules.md), [model map](../warehouse/README.md) and [analysis notes](../eda/INDEX.md) document their context. The [local engine](engine.js) maps phrases to trusted keys. Its short investigation notes on checkout, supply, payment and GMV summarize the [baseline report](../eda/REPORT.md). They describe the quarter rather than diagnosing a selected segment. Other why questions receive a guidance message.

This deterministic interface supports one metric, one optional dimension and named months in Q1 2027. It supports common segment values such as Bandung, Android, card and virtual account. Use exact catalog names when conversational aliases are unavailable. It does not generate SQL, run arbitrary joins, answer unrestricted questions, remember previous prompts or establish causes. Review the displayed interpretation. No individual profile rows, diagnostics, incidents or credentials are embedded.

## Refresh and evaluation

From the project root, use the [warehouse environment](../warehouse/README.md) and Node.js 24.

~~~powershell
.venv/Scripts/python.exe warehouse/build.py --verify
.venv/Scripts/python.exe ask/build.py
~~~

The builder reads DuckDB through the semantic query module, exports daily or monthly components and tests the assembled HTML before replacing the snapshot. It never sends prompts to a model. Review date rules and narrative notes when changing the baseline. The [test suite](test.js) checks metric and dimension routing, sample values, filters, unsupported inputs, initial rendering and controls using Node and a minimal DOM. It does not test visual layout or native browser downloads.

The same build also produces the [chat UI](../docs/offline.html). See [the deployment guide](API.md) for future AI integration.

## Offline timeline

Try "Grafik konversi booking mingguan per interface", "Weekly payment success by platform" or "GMV per bulan per platform". Change Total, Daily, Weekly and Monthly directly on the answer. Use the breakdown menu for supported dimensions. Explicit segment filters keep the specified segment. Retention supports total and monthly views only. The data table and CSV follow the controls.

The slider inspects each bucket. Weekly buckets use Monday start keys in CSV. The graph labels the first observed date. Q1 has 12 full weeks plus January 1–3 and March 29–31. Rates use sums of counts before division. Compare totals cautiously across unequal time spans. Search platform belongs to the search session, payment platform to the attempt session and booking platform to the originating form. The offline snapshot updates when ask/build.py runs.

