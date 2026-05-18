"use client";

import { createClient } from "@/lib/supabase/client";
import { resolvePostAuthPath } from "@/lib/auth/redirect-path";

export async function resolvePostAuthRedirectClient(next?: string | null) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return "/login";

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  return resolvePostAuthPath(profile?.role, next);
}
