-- Enable Realtime publication for platform_settings so rate changes sync instantly to all user panels

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'platform_settings'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_settings;
    END IF;
END
$$;

ALTER TABLE public.platform_settings REPLICA IDENTITY FULL;
