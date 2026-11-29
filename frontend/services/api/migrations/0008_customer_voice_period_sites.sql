ALTER TABLE public.customer_voice_runs
    ADD COLUMN months smallint NOT NULL DEFAULT 12,
    ADD CONSTRAINT ck_customer_voice_runs_months CHECK (months IN (1, 3, 6, 12, 24));

ALTER TABLE public.customer_voice_schedules
    ADD COLUMN months smallint NOT NULL DEFAULT 12,
    ADD CONSTRAINT ck_customer_voice_schedules_months CHECK (months IN (1, 3, 6, 12, 24));

CREATE TABLE public.customer_voice_sites (
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    review_sites text[] NOT NULL,
    forums text[] NOT NULL,
    blogs text[] NOT NULL,
    updated_by_user_id uuid,
    updated_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.customer_voice_sites
    ADD CONSTRAINT customer_voice_sites_pkey PRIMARY KEY (workspace_id, project_id);

ALTER TABLE ONLY public.customer_voice_sites
    ADD CONSTRAINT customer_voice_sites_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_sites
    ADD CONSTRAINT customer_voice_sites_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;
