-- NEW PLAYER REPORTS (0575): what players sent through "Report a problem" (Account, and the sign-in screen) and have not been closed. Read only.
-- Run:   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/reports/new-reports.sql
-- Signed-out reports (a forgotten password is one) have no auth_uid: the email the sender wrote is the way back; the owner resets by hand.
-- To close a report (the owner's or a lead's hand, NOT this file): update public.problem_reports set handled_at = now() where id = <id>;
begin transaction read only;
select r.id, r.created_at, r.company, r.auth_uid, r.name, r.email, r.body
  from public.problem_reports r
 where r.handled_at is null
 order by r.created_at desc
 limit 100;
rollback;
