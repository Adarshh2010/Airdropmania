create or replace function public.protect_profile_system_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  if public.is_admin() then
    return new;
  end if;

  if auth.uid() <> old.id then
    raise exception 'Profile cannot be edited by this user.';
  end if;

  if new.id is distinct from old.id
    or new.email is distinct from old.email
    or new.role is distinct from old.role
    or new.referral_code is distinct from old.referral_code
    or new.referred_by is distinct from old.referred_by
    or new.referral_earnings is distinct from old.referral_earnings
    or new.referral_claimed is distinct from old.referral_claimed
    or new.total_referrals is distinct from old.total_referrals then
    raise exception 'System profile fields cannot be edited directly.';
  end if;

  if new.kyc_status is distinct from old.kyc_status
    or new.kyc_document_url is distinct from old.kyc_document_url
    or new.kyc_submitted_at is distinct from old.kyc_submitted_at
    or new.kyc_reviewed_at is distinct from old.kyc_reviewed_at
    or new.kyc_rejection_reason is distinct from old.kyc_rejection_reason then
    if not (
      old.kyc_status in ('none', 'pending', 'rejected')
      and new.kyc_status = 'pending'
      and new.kyc_document_url is not null
      and new.kyc_document_url like auth.uid()::text || '/%'
      and new.kyc_submitted_at is not null
      and new.kyc_reviewed_at is null
      and new.kyc_rejection_reason is null
    ) then
      raise exception 'KYC fields cannot be edited directly.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_system_fields on public.profiles;
create trigger profiles_protect_system_fields
  before update on public.profiles
  for each row execute function public.protect_profile_system_fields();
