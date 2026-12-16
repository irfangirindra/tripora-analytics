"""Rebuild the supporting EDA tables from the published Hotels baseline."""
from collections import defaultdict, Counter
from datetime import date, timedelta

import sqlite3
import pandas as pd
from metrics import ROOT, HERE, load, summarize

out = HERE / "evidence"
out.mkdir(exist_ok=True)
db = sqlite3.connect((ROOT / "data/hotels.sqlite").as_uri() + "?mode=ro", uri=True)
monthly = summarize(load())["monthly"]
months = monthly.index.strftime("%Y-%m").tolist()


def table(name, data):
    df = pd.read_sql_query(data, db) if isinstance(data, str) else data
    assert not df.empty
    df.to_csv(out / (name + ".csv"), index=False)
    print(name, df.to_string(index=False), sep="\n")
    return df


def replay():
    rooms = defaultdict(dict)
    free = {}
    for city, room, night, capacity, adult_limit, plans in db.execute("""
        select city,room_type_id,night,sellable,capacity,
        (select count(*) from rate_plans p where p.room_type_id=r.room_type_id)
        from inventory_nights join room_types r using(room_type_id)
        join properties using(property_id)"""):
        rooms[city][room] = adult_limit, plans
        free[room, night] = capacity
    # Occupied slots include both holds and allocated nights. Only releases restore capacity.
    movements = iter(db.execute("""
        select at,room_type_id,m.night,from_state,to_state,date(o.submitted_at,'+7 hours')
        from inventory_movements m join booking_nights using(booking_id,night)
        join orders o using(booking_id) order by at,movement_id"""))
    step = next(movements, None)
    used = defaultdict(Counter)
    records = []
    for time, month, city, start, end, adults, observed, retry in db.execute("""
        select submitted_at,strftime('%Y-%m',submitted_at,'+7 hours'),city,arrival,
        departure,adults,result_count,parent_search_id is not null from searches
        where error is null order by submitted_at,search_id"""):
        while step and step[0] <= time:
            _, room, night, old, new, placed = step
            delta = int(old is None) - int(new == 'released')
            free[room, night] -= delta
            used[room, night][placed[:7]] += delta
            assert free[room, night] >= 0 and used[room, night][placed[:7]] >= 0
            step = next(movements, None)
        first = date.fromisoformat(start)
        nights = [(first + timedelta(days=i)).isoformat()
                  for i in range((date.fromisoformat(end)-first).days)]
        eligible = [r for r, (limit, _) in rooms[city].items() if limit >= adults]
        count = sum(rooms[city][r][1] for r in eligible if all(free[r,n] for n in nights))
        assert count == observed, (time, city, count, observed)
        full = any(all(not free[r,n] for r in eligible) for n in nights)
        # Static sensitivity check. Keep the realized current-month bookings unchanged.
        restored = not count and any(all(free[r,n] + sum(v for k,v in used[r,n].items()
                        if k < month) > 0 for n in nights) for r in eligible)
        records.append((month,city,retry,int(count==0),int(full),int(restored)))
    df = pd.DataFrame(records, columns=["month","city","retry","empty","full_night","restored"])
    df["searches"] = 1
    df["fragmented"] = df["empty"] - df["full_night"]
    assert df.fragmented.min() >= 0
    result = table("02_stock",df.groupby("month",as_index=False).sum(numeric_only=True))
    assert result["empty"].tolist()==monthly.empty_searches.tolist()
    assert result.searches.tolist()==monthly.successful_searches.tolist()
    df.groupby(["month","city","retry"],as_index=False).sum(numeric_only=True).to_csv(
        out/"02_city_retry.csv",index=False)


replay()
# Attribute downstream steps to a single search using the first quote for each journey.
funnel = table("03_search_path", """
with path as (
 select s.search_id, strftime('%Y-%m',s.submitted_at,'+7 hours') month,
 s.result_count, max(j.journey_id) journey, max(j.confirmed_at) confirmed
 from searches s left join quotes q using(search_id)
 left join journey_quotes jq using(quote_id) left join journey_funnel j using(journey_id)
 where s.error is null group by s.search_id)
select month,count(*) searches,sum(result_count>0) nonempty,count(journey) forms,
 count(confirmed) confirmed,round(100.0*count(confirmed)/count(*),2) confirmed_pct
from path group by month""")
assert funnel.forms.sum()==monthly.rendered.sum() and funnel.confirmed.sum()==monthly.confirmed.sum()
table("03_funnel", """
select strftime('%Y-%m',first_render_at,'+7 hours') month, platform,
 count(*) rendered,count(booking_id) submitted,count(funded_at) funded,count(confirmed_at) confirmed,
 round(100.0*count(confirmed_at)/count(*),2) conversion_pct
from journey_funnel group by month,platform""")
table("03_exits", """
with flags as (select journey_id,max(name='guest_details_validated') details,
 max(name='submit_clicked') clicked,max(name='submit_rejected') rejected
 from events where journey_id is not null group by journey_id)
select strftime('%Y-%m',first_render_at,'+7 hours') month,
 sum(not details) before_validation,sum(details and not clicked) before_click,
 sum(clicked and not rejected) clicked_without_rejection,sum(rejected) rejected
 from journey_funnel join flags using(journey_id) where booking_id is null group by month""")
payments = table("04_payments", """
with ranked as (select *,row_number() over(partition by booking_id order by started_at,attempt_id) seq
 from payment_attempts)
select strftime('%Y-%m',started_at,'+7 hours') month,method,count(*) attempts,
 sum(outcome='decline') declines,sum(outcome='error') errors,
 sum(coalesce(decision='late',0)) late,sum(coalesce(decision='funded',0)) funded,
 sum(seq>1) retries,sum(seq>1 and coalesce(decision='funded',0)) recovered,
 round(100.0*sum(coalesce(decision='funded',0))/count(*),2) success_pct
from ranked left join captures using(attempt_id) cross join runs where started_at>=start_at and started_at<end_at group by month,method""")
assert (payments.attempts==payments[['declines','errors','late','funded']].sum(axis=1)).all()
assert payments.funded.sum()==monthly.funded_attempts.sum()
table("04_expiries", """
with b as (select o.booking_id, count(attempt_id) n,max(decision='late') late
 from orders o left join payment_attempts using(booking_id) left join captures using(attempt_id)
 where status='expired' group by o.booking_id)
select count(*) expired,sum(n=0) no_attempt,sum(late) late,sum(n>0 and late is null) failed from b""")

assert payments.attempts.sum()==monthly.attempts.sum()
# Use the profile as the customer key. Assign each customer to one first-checkout group.
db.execute("""create temp view purchases as select c.*,
 strftime('%Y-%m',confirmed_at,'+7 hours') month,
 row_number() over(partition by profile_id order by confirmed_at,booking_id) seq
 from confirmed_orders c cross join runs where confirmed_at>=start_at and confirmed_at<end_at""")
segments = table("05_profiles", """
with customers as (select profile_id,max(case when seq=1 then checkout_type end) initial,
 count(*) bookings,sum(total_idr) gmv,count(distinct checkout_type) modes,
 sum(status='cancelled') cancelled from purchases group by profile_id)
select initial,count(*) profiles,sum(bookings) orders,sum(bookings>1) repeaters,
 sum(modes>1) both_modes,sum(cancelled) cancelled,sum(gmv) gmv,
 round(100.0*avg(bookings>1),2) repeat_pct from customers group by initial""")
assert segments.profiles.sum()==1905 and segments.orders.sum()==monthly.confirmations.sum()
table("05_guest_identity", """
select count(*) guest_confirmations,count(distinct p.profile_id) profiles,
 sum(registered_at<=submitted_at) already_registered,
 sum(registered_at>submitted_at) registered_later,sum(registered_at is null) still_unregistered
 from purchases p join users using(profile_id) where checkout_type='guest'""")
cohort = table("06_retention", """
with firsts as (select profile_id,month cohort,confirmed_at t from purchases where seq=1),
 per_profile as (select f.*,max(p.month=f.cohort and p.seq>1) same_month_repeat,
 max(p.month=strftime('%Y-%m',f.cohort||'-01','+1 month')) m1,
 max(p.month=strftime('%Y-%m',f.cohort||'-01','+2 months')) m2,
 max(p.seq>1 and unixepoch(p.confirmed_at)<unixepoch(t)+30*86400) repeat30,
 unixepoch(t)+30*86400<=unixepoch(end_at) eligible
 from firsts f join purchases p using(profile_id) cross join runs group by f.profile_id)
 select cohort,count(*) profiles,sum(same_month_repeat) same_month_repeat,
 case when cohort<'2027-03' then sum(m1) end m1,
 case when cohort<'2027-02' then sum(m2) end m2,
 sum(eligible) mature30,sum(eligible*repeat30) repeat30,
 round(100.0*sum(eligible*repeat30)/sum(eligible),2) pct30
 from per_profile group by cohort""")
assert cohort.profiles.sum()==segments.profiles.sum()
assert (cohort.repeat30<=cohort.mature30).all() and pd.isna(cohort.m1.iloc[-1])
sales = table("07_policy", """
select month,policy,count(*) confirmations,sum(status='cancelled') cancellations,
 sum(confirmed_at<cancel_before) eligible,sum(total_idr) gmv,
 sum(case when status='cancelled' then total_idr else 0 end) cancelled_idr,
 sum(status='no_show') no_shows,sum(status='confirmed') unresolved
 from purchases group by month,policy""")
cash = table("07_cash", """
select case when at>=end_at then 'Follow-up' else strftime('%Y-%m',at,'+7 hours') end period,
 sum(max(amount_idr,0)) captured,sum(max(-amount_idr,0)) settled_refunds,
 sum(amount_idr) net_cash from cash_movements cross join runs group by period""")
refunds = table("07_refunds", """
select reason,count(*) refunds,sum(amount_idr) amount_idr,
 sum(exists(select 1 from refund_transitions t where t.refund_id=r.refund_id and t.status='failed')) retried,
 round(avg((unixepoch(at)-unixepoch(requested_at))/3600.0),1) avg_hours
 from refunds r join refund_transitions using(refund_id) where refund_transitions.status='settled'
 group by reason""")
assert sales.gmv.sum()==monthly.confirmed_gmv_idr.sum()
assert sales.cancellations.sum()==monthly.cancellations.sum()
assert sales.gmv.sum()-sales.cancelled_idr.sum()==cash.net_cash.sum()
assert refunds.amount_idr.sum()==cash.settled_refunds.sum()
assert cash.net_cash.iloc[:3].tolist()==monthly.net_cash_idr.tolist()
mature = table("06_by_checkout", """
select a.checkout_type initial,count(*) profiles,
 sum(coalesce(unixepoch(b.confirmed_at)-unixepoch(a.confirmed_at)<30*86400,0)) repeat30
 from purchases a left join purchases b on a.profile_id=b.profile_id and b.seq=2
 cross join runs where a.seq=1 and unixepoch(a.confirmed_at)+30*86400<=unixepoch(end_at)
 group by a.checkout_type""")
assert mature.profiles.sum()==cohort.mature30.sum()
assert mature.repeat30.sum()==cohort.repeat30.sum()
# Hold the January attempt mix constant to separate composition from within-method shifts.
wide = payments.pivot(index="month",columns="method",values="attempts")
success = payments.pivot(index="month",columns="method",values="funded") / wide
mix = pd.DataFrame({"actual":monthly.payment_success.to_numpy(),
                    "jan_weights":(success * (wide.iloc[0]/wide.iloc[0].sum())).sum(axis=1)})
table("04_mix",mix.reset_index())
assert abs(mix.iloc[0].actual-mix.iloc[0].jan_weights)<1e-10
assert payments.groupby("month").attempts.sum().tolist()==monthly.attempts.tolist()
assert funnel.forms.tolist()==monthly.rendered.tolist()
assert funnel.confirmed.tolist()==monthly.confirmed.tolist()
db.close()

