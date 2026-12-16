{% for fact, stage in [('fct_bookings','stg_orders'), ('fct_payment_attempts','stg_payment_attempts'),
                        ('int_booking_journey','stg_journeys'), ('fct_searches','stg_searches'),
                        ('dim_customer','stg_users'), ('dim_hotel','stg_properties'),
                        ('fct_inventory_nights','stg_inventory_nights'), ('fct_booking_nights','stg_booking_nights')] %}
select '{{ fact }}' as model_name
where (select count(*) from {{ ref(fact) }}) <> (select count(*) from {{ ref(stage) }})
{% if not loop.last %}union all{% endif %}
{% endfor %}
