-- GREENMATE AI: prevent duplicate reminder rows for the same user/task/plant/time.
-- Safe to re-run. Existing duplicates, if any, must be reviewed before this index
-- can be created; this migration intentionally does not delete user data.

create unique index if not exists care_reminders_no_duplicate_schedule_idx
on public.care_reminders (
  user_id,
  lower(title),
  (coalesce(plant_id, '00000000-0000-0000-0000-000000000000'::uuid)),
  due_at
);

create index if not exists care_reminders_due_uncompleted_idx
on public.care_reminders (due_at)
where completed = false;
