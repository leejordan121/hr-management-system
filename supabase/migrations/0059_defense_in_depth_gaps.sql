-- ============================================================================
-- QA follow-up: close defense-in-depth gaps found during the full-system QA
-- pass. None of these are reachable through the app's own UI (Zod already
-- blocks each one there) -- these add the matching DB-level guard so a
-- direct API call can't bypass the app layer.
-- ============================================================================

-- 1. A job position's minimum salary could be set negative via a direct
--    insert/update, bypassing the app's zod schema. The existing check only
--    compares min against max when both are present; add the missing
--    standalone lower bound.
alter table public.job_positions
  add constraint job_positions_salary_range_min_non_negative
  check (salary_range_min is null or salary_range_min >= 0);

-- 2. A candidate's name could be saved as an empty/whitespace-only string
--    via a direct insert, bypassing the app's zod schema.
alter table public.candidates
  add constraint candidates_name_not_blank
  check (btrim(name) <> '');

-- 3. Neither the certifications nor training-certificates storage buckets
--    had a server-side size/type limit -- only the app layer enforced a
--    10MB cap, and neither restricted content type at all. Match the app's
--    own accept=".pdf,.jpg,.jpeg,.png" + 10MB rule at the bucket level too.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
where id in ('certifications', 'training-certificates');
