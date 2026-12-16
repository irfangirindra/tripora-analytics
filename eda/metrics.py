"""Explore the synthetic Hotels baseline. Run with Python 3.13."""
import sqlite3
from datetime import timedelta
from pathlib import Path
import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RATES = {
    "zero_result_rate": ("empty_searches", "successful_searches"),
    "login_success": ("verified_logins", "login_requests"),
    "submission_rate": ("submitted", "rendered"),
    "booking_conversion": ("confirmed", "rendered"),
    "same_session_conversion": ("converted_sessions", "origin_sessions"),
    "payment_success": ("funded_attempts", "attempts"),
    "fulfillment_failure_rate": ("supplier_failures", "funded_orders"),
    "guest_share": ("guest_confirmations", "confirmations"),
    "cancellation_rate": ("cancellations", "confirmations"),
    "review_coverage": ("reviewed_stays", "mature_stays"),
    "reminder_delivery_rate": ("reminders_delivered", "reminders_sent"),
    "funding_per_submission": ("funded", "submitted"),
    "confirmation_per_funded": ("confirmed", "funded"),
    "avg_booking_idr": ("confirmed_gmv_idr", "confirmations"),
}


def ratios(counts):
    result = counts.copy()
    for name, (num, den) in RATES.items():
        result[name] = counts[num] / counts[den].replace(0, float("nan"))
    return result


def load():
    db = sqlite3.connect((ROOT / "data/hotels.sqlite").as_uri() + "?mode=ro", uri=True)
    try:
        daily = pd.read_sql_query((ROOT / "metrics.sql").read_text(encoding="utf-8-sig"),
                                  db, parse_dates=["d"], index_col="d")
        # A distinct session must belong to one date before daily counts can be summed.
        assert not db.execute("""select origin_session_id from journey_funnel
            group by 1 having count(distinct date(first_render_at,'+7 hours'))>1""").fetchone()
        assert db.execute("""select unixepoch(cutoff)-unixepoch(end_at)
            from runs""").fetchone()[0] >= 86400 + 1020
    finally:
        db.close()
    assert daily.index.equals(pd.date_range("2027-01-01", periods=90))
    original = daily.columns.intersection(RATES)
    counts = daily.drop(columns=original).fillna(0).astype("int64")
    pd.testing.assert_frame_equal(ratios(counts)[original], daily[original], check_dtype=False)
    assert (counts.rendered >= counts.submitted).all()
    assert (counts.submitted >= counts.funded).all()
    assert (counts.funded >= counts.confirmed).all()
    return counts


def summarize(counts):
    counts = counts.assign(days=1)
    week_end = pd.DatetimeIndex([d.date() + timedelta(days=6-d.weekday()) for d in counts.index], name="d")
    frames = {
        "daily": ratios(counts),
        "weekly": ratios(counts.groupby(week_end).sum()),
        "monthly": ratios(counts.resample("MS").sum()),
        "rolling7": ratios(counts.rolling(7).sum().dropna()),
    }
    for key in ("weekly", "monthly"):
        pd.testing.assert_series_equal(frames[key][counts.columns].sum(), counts.sum())
    for frame in frames.values():
        frame["confirmations_per_day"] = frame.confirmations / frame.days
        frame["gmv_per_day_idr"] = frame.confirmed_gmv_idr / frame.days
    weekly = frames["weekly"]
    weekly["complete_week"] = weekly.days.eq(7)
    weekly.index = weekly.index.where(weekly.index <= counts.index.max(), counts.index.max())
    return frames


if __name__ == "__main__":
    frames = summarize(load())
    for name, frame in frames.items():
        frame.to_csv(HERE / f"{name}.csv", float_format="%.9f")
    print(frames["monthly"].T.round(4).to_string())


