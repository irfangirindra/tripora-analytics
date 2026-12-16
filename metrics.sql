-- One row per Jakarta reporting date. Different metrics use different cohort anchors.
-- Rates are fractions. The run cutoff includes the follow-up needed for mature cohorts.
WITH RECURSIVE dates(d) AS (
 SELECT date(start_at,'+7 hours') FROM runs
 UNION ALL SELECT date(d,'+1 day') FROM dates,runs WHERE date(d,'+1 day')<date(end_at,'+7 hours')
), search AS (
 SELECT date(submitted_at,'+7 hours') d,count(*) successful_searches,sum(result_count=0) empty_searches,avg(result_count=0) zero_result_rate
 FROM searches WHERE error IS NULL GROUP BY 1
), auth AS (
 SELECT date(requested_at,'+7 hours') d,count(*) login_requests,count(verified_at) verified_logins,avg(verified_at IS NOT NULL) login_success FROM login_flows GROUP BY 1
), funnel AS (
 SELECT date(first_render_at,'+7 hours') d,count(*) rendered,count(booking_id) submitted,
 count(funded_at) funded,count(confirmed_at) confirmed,avg(booking_id IS NOT NULL) submission_rate,
 avg(confirmed_at IS NOT NULL) booking_conversion,
 count(DISTINCT origin_session_id) origin_sessions,count(DISTINCT CASE WHEN confirmed_in_session THEN origin_session_id END) converted_sessions,
 1.0*count(DISTINCT CASE WHEN confirmed_in_session THEN origin_session_id END)/count(DISTINCT origin_session_id) same_session_conversion
 FROM journey_funnel GROUP BY 1
), payments AS (
 SELECT date(started_at,'+7 hours') d,count(*) attempts,sum(coalesce(decision='funded',0)) funded_attempts,avg(coalesce(decision='funded',0)) payment_success
 FROM payment_attempts LEFT JOIN captures USING(attempt_id) GROUP BY 1
), supply AS (
 SELECT date(funded_at,'+7 hours') d,count(*) funded_orders,sum(status='fulfillment_failed') supplier_failures,avg(status='fulfillment_failed') fulfillment_failure_rate
 FROM journey_funnel JOIN orders USING(booking_id) WHERE funded_at IS NOT NULL GROUP BY 1
), sales AS (
 SELECT date(confirmed_at,'+7 hours') d,count(*) confirmations,sum(checkout_type='guest') guest_confirmations,sum(status='cancelled') cancellations,sum(total_idr) confirmed_gmv_idr,
 avg(checkout_type='guest') guest_share,avg(status='cancelled') cancellation_rate
 FROM confirmed_orders GROUP BY 1
), cash AS (
 SELECT date(at,'+7 hours') d,sum(amount_idr) net_cash_idr FROM cash_movements GROUP BY 1
), feedback AS (
 SELECT date(effective_at,'+7 hours') d,count(*) mature_stays,count(review_id) reviewed_stays,avg(review_id IS NOT NULL) review_coverage
 FROM booking_transitions LEFT JOIN reviews USING(booking_id) CROSS JOIN runs
 WHERE status='completed' AND unixepoch(effective_at)+14*86400<=unixepoch(cutoff) GROUP BY 1
), reminders AS (
 SELECT date(s.at,'+7 hours') d,count(*) reminders_sent,count(m.event_id) reminders_delivered,avg(m.event_id IS NOT NULL) reminder_delivery_rate
 FROM messages JOIN message_events s USING(message_id)
 LEFT JOIN message_events m ON m.message_id=s.message_id AND m.status='delivered'
 WHERE purpose='review' AND s.status='sent' GROUP BY 1
)
SELECT * FROM dates LEFT JOIN search USING(d) LEFT JOIN auth USING(d)
 LEFT JOIN funnel USING(d) LEFT JOIN payments USING(d) LEFT JOIN supply USING(d)
 LEFT JOIN sales USING(d) LEFT JOIN cash USING(d) LEFT JOIN feedback USING(d)
 LEFT JOIN reminders USING(d) ORDER BY d;


