CREATE TABLE public.web_analytics_snapshots (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    preset_window_days integer NOT NULL,
    window_start date NOT NULL,
    window_end date NOT NULL,
    report jsonb NOT NULL,
    source_revision character varying(64) NOT NULL,
    formula_version character varying(64) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_web_analytics_snapshots_window CHECK (window_start <= window_end AND preset_window_days > 0)
);

ALTER TABLE ONLY public.web_analytics_snapshots
    ADD CONSTRAINT web_analytics_snapshots_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.web_analytics_snapshots
    ADD CONSTRAINT uq_web_analytics_snapshots_preset UNIQUE (workspace_id, project_id, preset_window_days);

ALTER TABLE ONLY public.web_analytics_snapshots
    ADD CONSTRAINT web_analytics_snapshots_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;
