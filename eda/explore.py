"""Build the offline trend report and the supporting CSV files."""
import sqlite3
from hashlib import sha256
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from metrics import ROOT, HERE, load, summarize

# The written interpretation below is specific to the published baseline.
if sha256((ROOT / "data/hotels.sqlite").read_bytes()).hexdigest() != "63f0e21334a8f9ae3e455d03fb18cd267555c7a3ecf13c3dc0640df9deef1f86":
    raise ValueError("Review the narrative for the new dataset before publishing.")
frames = summarize(load())
for name, frame in frames.items():
    frame.to_csv(HERE / f"{name}.csv", float_format="%.9f")
months = frames["monthly"]
db = sqlite3.connect((ROOT / "data/hotels.sqlite").as_uri() + "?mode=ro", uri=True)
cities = pd.read_sql_query("""
    SELECT substr(date(submitted_at,'+7 hours'),1,7) month, city,
           count(*) first_searches, sum(result_count=0) empty,
           avg(result_count=0) zero_result_rate
    FROM searches, runs
    WHERE error IS NULL AND parent_search_id IS NULL
      AND submitted_at >= start_at AND submitted_at < end_at
    GROUP BY 1,2 ORDER BY 1,2""", db)
value = pd.read_sql_query("""
    SELECT substr(date(confirmed_at,'+7 hours'),1,7) month,
           count(*) bookings, sum(julianday(departure)-julianday(arrival)) nights,
           sum(o.total_idr) gmv
    FROM confirmed_orders o JOIN quotes USING(quote_id) JOIN searches USING(search_id)
    CROSS JOIN runs WHERE confirmed_at >= start_at AND confirmed_at < end_at
    GROUP BY 1 ORDER BY 1""", db)
db.close()
assert value.bookings.tolist() == months.confirmations.tolist()
assert value.gmv.tolist() == months.confirmed_gmv_idr.tolist()
value["nights_per_booking"] = value.nights / value.bookings
value["gmv_per_night_idr"] = value.gmv / value.nights
cities.to_csv(HERE / "first_searches.csv", index=False)
value.to_csv(HERE / "booking_value.csv", index=False)

panels = [
    ("zero_result_rate", "Empty searches", ".1%", "#bf542e"),
    ("booking_conversion", "Booking conversion", ".1%", "#076959"),
    ("payment_success", "Payment success", ".1%", "#3456ae"),
    ("gmv_per_day_idr", "Confirmed GMV per day · IDR millions", ".1f", "#70489e"),
]
fig = make_subplots(rows=2, cols=2, subplot_titles=[p[1] for p in panels],
                    horizontal_spacing=.11, vertical_spacing=.2)
for frequency in ["rolling7", "daily"]:
    frame = frames[frequency]
    for i, (key, title, fmt, color) in enumerate(panels):
        row, col = i // 2 + 1, i % 2 + 1
        y = frame[key] / (1e6 if key.endswith("idr") else 1)
        fig.add_trace(go.Scatter(x=frame.index, y=y, name=title, mode="lines",
                      line=dict(color=color, width=2.5), visible=frequency=="rolling7",
                      hovertemplate="%{x|%d %b} · %{y:"+fmt+"}<extra></extra>"), row, col)
        fig.update_yaxes(tickformat=fmt, rangemode="tozero", row=row, col=col)
fig.update_layout(template="plotly_white", height=590, showlegend=False,
                  font=dict(family="Arial",color="#183149"), margin=dict(l=55,r=30,t=110,b=40),
                  updatemenus=[dict(type="buttons",direction="right",x=0,xanchor="left",y=1.23,
                     buttons=[dict(label=label,method="update",args=[dict(visible=vis)])
                     for label,vis in [("Trailing 7 days",[True]*4+[False]*4),
                                       ("Daily",[False]*4+[True]*4)]])])
fig.update_xaxes(tickformat="%d %b", showgrid=False, nticks=5)
chart = fig.to_html(full_html=False, include_plotlyjs=True, div_id="trends",
                    config={"displayModeBar":False,"responsive":True})
summary = months.copy()
summary.index = summary.index.strftime("%B")
summary.index.name = None
columns = ["successful_searches","zero_result_rate","rendered","submission_rate",
           "booking_conversion","payment_success","confirmations_per_day","avg_booking_idr",
           "gmv_per_day_idr","net_cash_idr"]
display = pd.DataFrame(index=summary.index)
for k in columns:
    fmt = ",.0f" if k.endswith("idr") or k in ("successful_searches","rendered") else (
        ".2f" if k=="confirmations_per_day" else ".2%")
    display[k.replace("_"," ").capitalize().replace("idr","IDR")] = summary[k].map(lambda x:format(x,fmt))
city_table = cities.pivot(index="city",columns="month",values="zero_result_rate")
city_table.columns.name = city_table.index.name = None
html = f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tripora | Hotels trend review</title>
<style>body{{font:16px/1.55 Arial;color:#183149;background:#f4f7f9;margin:0}}
main{{max-width:1080px;margin:auto;padding:4vw}}section{{background:white;border-radius:14px;
padding:22px;margin:20px 0;overflow-x:auto}}h1{{font-size:clamp(26px,4vw,46px);line-height:1.12}}
b,small{{color:#076959}}table{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}}
th,td{{padding:8px;text-align:right;border-bottom:1px solid #e1e9ef}}th:first-child{{text-align:left}}
thead{{background:#eef6f5}}#trends{{min-width:680px}}p{{max-width:860px}}</style>
<main><small>TRIPORA &nbsp; / &nbsp; HOTELS &nbsp; / &nbsp; SYNTHETIC · JAN–MAR 2027 · JAKARTA</small>
<h1>More searches, fewer available matches</h1>
<p>In March, 1,599 of 6,293 successful searches returned no offers. Among visitors who reached
a booking form, 818 of 1,653 journeys converted. These measures describe different stages.</p>
<section>{chart}<p>Each trailing point ends on the displayed day and includes six prior days.
Rates use pooled counts. The first complete window ends on 7 January.</p></section>
<section><h2>Monthly scorecard</h2>{display.T.to_html(border=0)}
<p>Conversion follows the first form render. Sales follow the first confirmation.
Net cash includes refunds on settlement dates. Compare per-day values across unequal months.</p></section>
<section><h2>Does the increase persist without retries?</h2>
<p>Share of successful initial searches with zero offers by destination.</p>
{city_table.to_html(border=0,float_format=lambda x:f"{x:.2%}")}
<p>All six cities rose from January to March. The simulation starts with free inventory and
no earlier reservations. Treat the first month as a warm-up when interpreting availability.</p></section>
<section><h2>Why did March GMV grow?</h2>
<p>From February to March, confirmations per day rose from 25.86 to 26.39.
Average nights per booking rose from 2.42 to 2.80 and all-in GMV per booked night rose
from IDR 784,567 to IDR 816,067. Together these explain the increase in daily GMV.
Changes in the mix of stays can move these averages.</p></section></main></html>"""
(HERE / "trends.html").write_text(html,encoding="utf-8")

