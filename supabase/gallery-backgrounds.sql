-- Public image URLs only. Existing edit_brand policy limits writes to the owner.
alter table public.brand_options
 add column if not exists event_background text check (event_background ~* '^https://i[.]imgur[.]com/[a-z0-9]{1,80}[.](jpg|jpeg|png|gif|webp|avif)$'),
 add column if not exists project_background text check (project_background ~* '^https://i[.]imgur[.]com/[a-z0-9]{1,80}[.](jpg|jpeg|png|gif|webp|avif)$'),
 add column if not exists milestone_background text check (milestone_background ~* '^https://i[.]imgur[.]com/[a-z0-9]{1,80}[.](jpg|jpeg|png|gif|webp|avif)$');
