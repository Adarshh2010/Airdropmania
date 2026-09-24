-- Prevent deposit credit RPCs from being called by authenticated browser clients.
-- Deposit credits must only be created by the trusted server-side monitor.
-- Keep the explicit service_role grant so the worker can continue to credit
-- validated on-chain deposits.

REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) FROM anon;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) TO service_role;
