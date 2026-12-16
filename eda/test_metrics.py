import unittest
from datetime import timedelta
import pandas as pd
from metrics import load, summarize, ratios


class MetricsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.counts = load()
        cls.frames = summarize(cls.counts)

    def test_calendar(self):
        w = self.frames["weekly"]
        self.assertEqual(w.days.tolist(), [3] + [7]*12 + [3])
        self.assertEqual(w.complete_week.sum(), 12)
        self.assertEqual(w.index[-1], self.counts.index[-1])
        self.assertEqual(self.frames["rolling7"].shape[0], 84)

    def test_funnel(self):
        m = self.frames["monthly"]
        self.assertEqual(m.rendered.sum(), 4691)
        self.assertEqual(m.confirmed.sum(), 2316)
        self.assertEqual(m.confirmed_gmv_idr.sum(), 4835202800)
        product = m.submission_rate * m.funding_per_submission * m.confirmation_per_funded
        pd.testing.assert_series_equal(m.booking_conversion, product, check_names=False)
        self.assertEqual(m.iloc[0].confirmed, 776)
        self.assertEqual(m.iloc[0].confirmations, 774)

    def test_rolling(self):
        for end, row in self.frames["rolling7"].iterrows():
            window = self.counts.loc[end.to_pydatetime()-timedelta(days=6):end]
            self.assertAlmostEqual(row.payment_success, window.funded_attempts.sum()/window.attempts.sum())
            self.assertAlmostEqual(row.gmv_per_day_idr, window.confirmed_gmv_idr.sum()/7)

    def test_empty_denominator(self):
        self.assertTrue(ratios(self.counts*0).booking_conversion.isna().all())


if __name__ == "__main__":
    unittest.main()

