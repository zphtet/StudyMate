-- Spec 002 FR-004 (continues 20261129081011_lesson_video_resources): 0_init declared the kind list
-- inline, so Postgres named it lesson_resources_kind_check; the name is kept and 'video' added.
alter table public.lesson_resources drop constraint lesson_resources_kind_check;
alter table public.lesson_resources add constraint lesson_resources_kind_check
  check (kind in ('file', 'link', 'video', 'audio', 'image'));
