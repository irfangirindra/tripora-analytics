with nightly as (
    select booking_id, count(*) as n, count(distinct night) as dates,
           sum(base_idr) as amount, min(night) as first_night, max(night) as last_night
    from {{ ref('fct_booking_nights') }}
    group by booking_id
)
select b.booking_id
from {{ ref('fct_bookings') }} b
left join nightly using (booking_id)
left join {{ ref('dim_customer') }} c on b.profile_id = c.profile_id
left join {{ ref('dim_hotel') }} h on b.property_id = h.property_id
where h.property_id is null or nightly.n is distinct from b.nights or n <> dates
   or first_night <> b.arrival or last_night <> b.departure - 1
   or b.base_idr <> amount or b.total_idr <> b.base_idr + b.tax_idr + b.fee_idr
   or (b.checkout_type = 'guest' and (b.account_id is not null
       or (b.funded_at is null) <> (b.profile_id is null)
       or (b.funded_at is not null and c.email_key is distinct from b.contact_email_key)))
   or (b.checkout_type = 'authenticated' and (b.account_id is null
       or b.account_id is distinct from c.account_id or c.registered_at > b.submitted_at))
   or (b.funded_at is not null and b.funded_at >= b.payment_deadline)
   or (b.confirmed_at is not null and (b.funded_at is null or b.confirmed_at < b.funded_at
       or b.confirmed_at >= b.funded_at + interval '2 minutes'))
