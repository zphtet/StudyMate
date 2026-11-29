-- Spec 002 FR-004: a lesson attachment can be a video, a YouTube link that plays inside the
-- lesson. Written by hand: LessonResource.kind is already a string, so schema.prisma has no model
-- change; only the CHECK constraint (SQL-only, docs/data-model.md §7) learns the new kind.
-- Like a link, a video has a url and no storage path.
alter table public.lesson_resources drop constraint lesson_resources_target_check;
alter table public.lesson_resources add constraint lesson_resources_target_check check (
  (kind in ('link', 'video') and url is not null and storage_path is null)
  or (kind not in ('link', 'video') and storage_path is not null and url is null));
