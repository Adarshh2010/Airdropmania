-- Security: users may no longer insert rows into public.orders directly.
--
-- Every order is created server-side through create_wallet_order_for_user
-- (balance debit, live-rate check, payout snapshot validation). The old
-- orders_insert_own policy let any signed-in user insert an order with any
-- amount, rate, status or claimed tx hash straight through the REST API.

DROP POLICY IF EXISTS orders_insert_own ON public.orders;
