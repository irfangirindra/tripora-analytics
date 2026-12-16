"""Render portable SVG charts for the portfolio report from checked CSVs."""
from pathlib import Path
import pandas as pd

base = Path(__file__).resolve().parent
dest = base / "figures"
dest.mkdir(exist_ok=True)
m = pd.read_csv(base / "monthly.csv")
s = pd.read_csv(base / "evidence/03_search_path.csv")
p = pd.read_csv(base / "evidence/04_payments.csv")
v = pd.read_csv(base / "booking_value.csv")
assert list(m.d.str[:7]) == list(s.month) == list(v.month)
ink = "#17334b"


def draw(name, title, panels, note):
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 316" width="1000" height="316" font-family="Arial,sans-serif" fill="{ink}">',
           f'<title>{title}</title><rect width="1000" height="316" rx="18" fill="#f4f7fa"/>']

    def label(x, y, text, size=17, weight=400):
        svg.append(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}">{text}</text>')

    label(26, 41, title, 25, 700)
    for i, (caption, values, limit, suffix, color) in enumerate(panels):
        x = 26 + 326*i
        label(x, 88, caption, 18, 700)
        for j, (month, val) in enumerate(zip(["Jan","Feb","Mar"], values, strict=True)):
            y = 112 + 48*j
            assert 0 <= val <= limit
            label(x, y+17, month)
            for width, fill in [(168, "#dfe7ee"), (168*val/limit, color)]:
                svg.append(f'<rect x="{x+46}" y="{y}" width="{width:.2f}" height="22" rx="4" fill="{fill}"/>')
            label(x+222, y+17, f"{val:.2f}{suffix}", 17, 700)
    label(26, 287, note, 16)
    (dest / (name+".svg")).write_text("\n".join(svg+["</svg>"]), encoding="utf8")


teal, rust, blue = "#007c70", "#ba4c25", "#345fb3"
draw("search","Where search demand meets available supply",[
    ("Searches with no offers",100*m.zero_result_rate,60,"%",rust),
    ("Confirmed per search",100*s.confirmed/s.searches,60,"%",blue),
    ("Confirmed per form",100*m.booking_conversion,60,"%",teal)],
    "Shared scale from 0 to 60%. Searches include revisions and exclude service failures.")
rates = p.pivot(index="month",columns="method",values="success_pct")
draw("payments","Payment attempts that funded a booking",[
    ("Card",rates.card,100,"%",teal),
    ("Virtual account",rates.virtual_account,100,"%",rust),
    ("All methods",100*m.payment_success,100,"%",blue)],
    "Shared scale from 0 to 100%. Each retry is a separate attempt.")
draw("value","How daily confirmed booking value changed",[
    ("Confirmations per day",m.confirmations_per_day,30,"",blue),
    ("Nights per confirmation",v.nights_per_booking,3,"",teal),
    ("Daily GMV · IDR millions",m.gmv_per_day_idr/1e6,70,"",blue)],
    "Compare months within each panel. Scales start at zero and differ by unit.")
