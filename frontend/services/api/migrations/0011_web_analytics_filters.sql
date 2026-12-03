ALTER TABLE public.web_analytics_snapshots
    ADD COLUMN channel character varying(128) DEFAULT ''::character varying NOT NULL;

ALTER TABLE ONLY public.web_analytics_snapshots
    DROP CONSTRAINT uq_web_analytics_snapshots_preset;

ALTER TABLE ONLY public.web_analytics_snapshots
    ADD CONSTRAINT uq_web_analytics_snapshots_preset UNIQUE (workspace_id, project_id, preset_window_days, channel);

CREATE TABLE public.web_analytics_views (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    name character varying(80) NOT NULL,
    range character varying(16) NOT NULL,
    channel character varying(128) DEFAULT ''::character varying NOT NULL,
    path character varying(128) NOT NULL,
    tab character varying(32) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_web_analytics_views_name CHECK (length(btrim(name)) > 0)
);

ALTER TABLE ONLY public.web_analytics_views
    ADD CONSTRAINT web_analytics_views_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.web_analytics_views
    ADD CONSTRAINT uq_web_analytics_views_name UNIQUE (workspace_id, project_id, name);

ALTER TABLE ONLY public.web_analytics_views
    ADD CONSTRAINT web_analytics_views_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;
