PRAGMA foreign_keys=ON;
CREATE TABLE runs(seed INTEGER PRIMARY KEY, start_at TEXT, end_at TEXT, cutoff TEXT, version TEXT);
CREATE TABLE users(profile_id INTEGER PRIMARY KEY,email_key TEXT UNIQUE NOT NULL,profile_creation_source TEXT NOT NULL,created_at TEXT NOT NULL,account_id INTEGER UNIQUE REFERENCES accounts, registered_at TEXT,is_registered INTEGER GENERATED ALWAYS AS (account_id IS NOT NULL) STORED);
CREATE TABLE accounts(account_id INTEGER PRIMARY KEY,profile_id INTEGER UNIQUE REFERENCES users,verified_at TEXT);
CREATE TABLE sessions(session_id INTEGER PRIMARY KEY,anonymous_id TEXT,device_id TEXT,account_id INTEGER REFERENCES accounts,platform TEXT,version TEXT,channel TEXT,first_at TEXT,last_at TEXT);
CREATE TABLE properties(property_id INTEGER PRIMARY KEY,name TEXT,city TEXT,zone TEXT,tier TEXT);
CREATE TABLE room_types(room_type_id INTEGER PRIMARY KEY,property_id INTEGER REFERENCES properties,category TEXT,capacity INTEGER,base_idr INTEGER);
CREATE TABLE rate_plans(rate_plan_id INTEGER PRIMARY KEY,room_type_id INTEGER REFERENCES room_types,policy TEXT,breakfast INTEGER);
CREATE TABLE inventory_nights(room_type_id INTEGER REFERENCES room_types,night TEXT,sellable INTEGER,held INTEGER,allocated INTEGER,consumed INTEGER,PRIMARY KEY(room_type_id,night),CHECK(min(held,allocated,consumed)>=0 AND held+allocated+consumed<=sellable));
CREATE TABLE searches(search_id INTEGER PRIMARY KEY,parent_search_id INTEGER REFERENCES searches,session_id INTEGER REFERENCES sessions,submitted_at TEXT,city TEXT,arrival TEXT,departure TEXT,adults INTEGER,preferred_policy TEXT,result_count INTEGER,error TEXT);
CREATE TABLE quotes(quote_id INTEGER PRIMARY KEY,search_id INTEGER REFERENCES searches,rate_plan_id INTEGER REFERENCES rate_plans,issued_at TEXT,expires_at TEXT,base_idr INTEGER,tax_idr INTEGER,fee_idr INTEGER,total_idr INTEGER,cancel_before TEXT);
CREATE TABLE quote_nights(quote_id INTEGER REFERENCES quotes,night TEXT,base_idr INTEGER,PRIMARY KEY(quote_id,night));
CREATE TABLE journeys(journey_id INTEGER PRIMARY KEY,origin_session_id INTEGER REFERENCES sessions,first_render_at TEXT);
CREATE TABLE journey_quotes(journey_id INTEGER REFERENCES journeys,quote_id INTEGER REFERENCES quotes,attached_at TEXT,PRIMARY KEY(journey_id,quote_id));
CREATE TABLE orders(booking_id INTEGER PRIMARY KEY,journey_id INTEGER UNIQUE REFERENCES journeys,origin_session_id INTEGER REFERENCES sessions,submit_session_id INTEGER REFERENCES sessions,submission_key TEXT UNIQUE,contact_email_key TEXT,checkout_type TEXT,is_logged_in INTEGER,account_id INTEGER REFERENCES accounts,profile_id INTEGER REFERENCES users,quote_id INTEGER UNIQUE REFERENCES quotes,submitted_at TEXT,payment_deadline TEXT,currency TEXT,base_idr INTEGER,tax_idr INTEGER,fee_idr INTEGER,total_idr INTEGER,policy TEXT,cancel_before TEXT,status TEXT,reminder_channel TEXT,CHECK(is_logged_in=(account_id IS NOT NULL)));
CREATE TABLE booking_nights(booking_id INTEGER REFERENCES orders,room_type_id INTEGER,night TEXT,base_idr INTEGER,state TEXT,PRIMARY KEY(booking_id,night),FOREIGN KEY(room_type_id,night) REFERENCES inventory_nights);
CREATE TABLE inventory_movements(movement_id INTEGER PRIMARY KEY,booking_id INTEGER,night TEXT,at TEXT,from_state TEXT,to_state TEXT,FOREIGN KEY(booking_id,night) REFERENCES booking_nights);
CREATE TABLE booking_transitions(transition_id INTEGER PRIMARY KEY,booking_id INTEGER REFERENCES orders,prior TEXT,status TEXT,reason TEXT,effective_at TEXT,ingested_at TEXT);
CREATE TABLE payment_attempts(attempt_id INTEGER PRIMARY KEY,booking_id INTEGER REFERENCES orders,session_id INTEGER REFERENCES sessions,method TEXT,started_at TEXT,amount_idr INTEGER,currency TEXT,outcome TEXT,resolved_at TEXT);
CREATE TABLE captures(capture_id INTEGER PRIMARY KEY,attempt_id INTEGER REFERENCES payment_attempts,provider_capture_id TEXT UNIQUE,verified_at TEXT,amount_idr INTEGER,currency TEXT,decision TEXT);
CREATE TABLE refunds(refund_id INTEGER PRIMARY KEY,capture_id INTEGER UNIQUE REFERENCES captures,reason TEXT,requested_at TEXT,amount_idr INTEGER,status TEXT);
CREATE TABLE refund_transitions(transition_id INTEGER PRIMARY KEY,refund_id INTEGER REFERENCES refunds,status TEXT,at TEXT);
CREATE TABLE vouchers(voucher_id INTEGER PRIMARY KEY,booking_id INTEGER UNIQUE REFERENCES orders,issued_at TEXT,voided_at TEXT);
CREATE TABLE messages(message_id INTEGER PRIMARY KEY,booking_id INTEGER REFERENCES orders,purpose TEXT,channel TEXT,queued_at TEXT,UNIQUE(booking_id,purpose));
CREATE TABLE message_events(event_id INTEGER PRIMARY KEY,message_id INTEGER REFERENCES messages,status TEXT,at TEXT);
CREATE TABLE reviews(review_id INTEGER PRIMARY KEY,booking_id INTEGER UNIQUE REFERENCES orders,account_id INTEGER REFERENCES accounts,rating INTEGER CHECK(rating BETWEEN 1 AND 5),submitted_at TEXT);
CREATE TABLE events(event_id INTEGER PRIMARY KEY,source TEXT,name TEXT,occurred_at TEXT,ingested_at TEXT,anonymous_id TEXT,session_id INTEGER REFERENCES sessions,account_id INTEGER REFERENCES accounts,platform TEXT,version TEXT,channel TEXT,business_unit TEXT,journey_id INTEGER REFERENCES journeys,booking_id INTEGER REFERENCES orders,context TEXT CHECK(json_valid(context)));
CREATE INDEX event_journey ON events(journey_id,name);
CREATE INDEX event_session ON events(session_id,occurred_at);
CREATE INDEX transition_booking ON booking_transitions(booking_id,status);
CREATE INDEX attempt_booking ON payment_attempts(booking_id);
CREATE INDEX event_name ON events(name);
CREATE VIEW cash_movements AS
 SELECT capture_id,verified_at AS at,amount_idr FROM captures UNION ALL
 SELECT r.capture_id,t.at,-r.amount_idr FROM refunds r JOIN refund_transitions t USING(refund_id) WHERE t.status='settled';
CREATE VIEW confirmed_orders AS SELECT o.*,t.effective_at AS confirmed_at,t.ingested_at AS confirmation_ingested_at FROM orders o JOIN booking_transitions t USING(booking_id) WHERE t.status='confirmed';
CREATE VIEW login_flows AS
 SELECT json_extract(context,'$.flow_id') AS flow_id,journey_id,session_id,
 json_extract(context,'$.provider') AS provider,
 min(CASE WHEN name='otp_requested' THEN occurred_at END) AS requested_at,
 min(CASE WHEN name='otp_delivered' THEN occurred_at END) AS delivered_at,
 max(CASE WHEN name='login_verified' THEN occurred_at END) AS verified_at,
 max(CASE WHEN name='otp_rejected' THEN json_extract(context,'$.reason') END) AS rejection
 FROM events WHERE name IN ('otp_requested','otp_delivered','login_verified','otp_rejected')
 GROUP BY json_extract(context,'$.flow_id'),journey_id,session_id,json_extract(context,'$.provider');
CREATE VIEW journey_funnel AS
 SELECT j.*,s.platform,s.version,o.booking_id,o.submitted_at,o.checkout_type,
 t.effective_at AS funded_at,c.confirmed_at,c.confirmation_ingested_at,
 CASE WHEN unixepoch(c.confirmed_at)<unixepoch(s.last_at)+1800 THEN 1 ELSE 0 END AS confirmed_in_session
 FROM journeys j JOIN sessions s ON s.session_id=j.origin_session_id
 LEFT JOIN orders o USING(journey_id)
 LEFT JOIN booking_transitions t ON t.booking_id=o.booking_id AND t.status='confirming'
 LEFT JOIN confirmed_orders c ON c.booking_id=o.booking_id;
