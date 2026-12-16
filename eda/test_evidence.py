"""Reconcile EDA exports against source totals and baseline boundaries."""
import sqlite3
import unittest
import pandas as pd
from metrics import ROOT, HERE


def read(name):
    return pd.read_csv(HERE / "evidence" / (name + ".csv"))


class Evidence(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect((ROOT / "data/hotels.sqlite").as_uri()+"?mode=ro",uri=True)
        self.addCleanup(self.db.close)

    def count(self, sql):
        return self.db.execute(sql).fetchone()[0]

    def test_supply(self):
        s = read("02_stock")
        self.assertEqual(s["empty"].sum(),self.count("select count(*) from searches where result_count=0"))
        self.assertTrue((s["empty"] == s.full_night+s.fragmented).all())
        self.assertTrue((s.restored <= s["empty"]).all())
        self.assertEqual(s.restored.iloc[0],0)
        self.assertEqual(s.restored.iloc[-1],1528)

    def test_journeys(self):
        self.assertEqual(read("03_exits").iloc[:,1:].sum().sum(),
                         self.count("select count(*) from journeys left join orders using(journey_id) where booking_id is null"))
        self.assertEqual(read("03_funnel").confirmed.sum(),read("03_search_path").confirmed.sum())

    def test_attempt_window(self):
        p = read("04_payments")
        self.assertEqual(self.count("select count(*) from payment_attempts")-p.attempts.sum(),1)
        self.assertEqual(p.late.sum(),298)
        self.assertEqual(read("04_expiries").late.sum(),299)
        self.assertEqual(p.recovered.sum(),156)

    def test_customer_grain(self):
        self.assertEqual(read("05_profiles").repeaters.sum(),self.count(
            "select count(*) from (select profile_id from confirmed_orders group by profile_id having count(*)>1)"))
        self.assertEqual(read("06_retention").repeat30.sum(),self.count("""
            with c as (select profile_id,min(unixepoch(confirmed_at)) t from confirmed_orders group by profile_id)
            select count(distinct profile_id) from c join confirmed_orders using(profile_id) cross join runs
            where t+2592000<=unixepoch(end_at) and unixepoch(confirmed_at)>t and unixepoch(confirmed_at)<t+2592000"""))

    def test_cash(self):
        self.assertEqual(read("07_refunds").refunds.sum(),self.count("select count(*) from refunds"))
        self.assertEqual(read("07_cash").net_cash.sum(),self.count(
            "select sum(total_idr) from confirmed_orders where status!='cancelled'"))
        self.assertEqual(read("07_policy").eligible.sum(),1428)


if __name__ == "__main__":
    unittest.main()
