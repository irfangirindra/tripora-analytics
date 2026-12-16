select d
from {{ ref('mart_daily_performance') }}
where confirmed > funded or funded > submitted or submitted > rendered
   or converted_sessions > origin_sessions or origin_sessions > rendered
   or funded_attempts > attempts or supplier_failures > funded_orders
   or empty_searches > successful_searches or verified_logins > login_requests
   or guest_confirmations > confirmations or cancellations > confirmations
   or reviewed_stays > mature_stays or reminders_delivered > reminders_sent
   or confirmed_gmv_idr < 0
   or booking_conversion is distinct from confirmed / nullif(rendered, 0)
   or payment_success is distinct from funded_attempts / nullif(attempts, 0)

