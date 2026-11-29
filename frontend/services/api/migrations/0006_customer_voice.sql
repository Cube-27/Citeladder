CREATE TABLE public.customer_voice_schedules (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    cadence character varying(16) NOT NULL,
    depth character varying(16) NOT NULL,
    sources jsonb NOT NULL,
    enabled boolean NOT NULL,
    next_run_at timestamp with time zone,
    last_run_at timestamp with time zone,
    last_outcome character varying(64),
    failure_count integer NOT NULL,
    last_error character varying(64) NOT NULL,
    last_failure_at timestamp with time zone,
    lease_owner character varying(128),
    lease_expires_at timestamp with time zone,
    created_by_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_customer_voice_schedules_cadence CHECK (cadence IN ('monthly', 'quarterly')),
    CONSTRAINT ck_customer_voice_schedules_depth CHECK (depth IN ('quick', 'standard', 'deep')),
    CONSTRAINT ck_customer_voice_schedules_next CHECK (NOT enabled OR next_run_at IS NOT NULL),
    CONSTRAINT ck_customer_voice_schedules_failures CHECK (failure_count >= 0)
);

ALTER TABLE ONLY public.customer_voice_schedules
    ADD CONSTRAINT customer_voice_schedules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_voice_schedules
    ADD CONSTRAINT uq_customer_voice_schedules_project UNIQUE (workspace_id, project_id);

ALTER TABLE ONLY public.customer_voice_schedules
    ADD CONSTRAINT uq_customer_voice_schedules_ws_project_id UNIQUE (workspace_id, project_id, id);

CREATE INDEX ix_customer_voice_schedules_due ON public.customer_voice_schedules USING btree (next_run_at, id) WHERE enabled;

ALTER TABLE ONLY public.customer_voice_schedules
    ADD CONSTRAINT customer_voice_schedules_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_schedules
    ADD CONSTRAINT customer_voice_schedules_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.customer_voice_runs (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    trigger character varying(16) NOT NULL,
    schedule_id uuid,
    scheduled_for timestamp with time zone,
    status character varying(16) NOT NULL,
    stage character varying(16),
    depth character varying(16) NOT NULL,
    sources jsonb NOT NULL,
    country_code character varying(8) NOT NULL,
    language_code character varying(16) NOT NULL,
    brand_name character varying(255) NOT NULL,
    estimated_credits integer NOT NULL,
    platform_call_id uuid,
    charged_credits integer,
    cost_microusd bigint NOT NULL,
    searches integer NOT NULL,
    pages_planned integer NOT NULL,
    pages_read integer NOT NULL,
    pages_reused integer NOT NULL,
    objections integer NOT NULL,
    new_objections integer NOT NULL,
    quotes_total integer NOT NULL,
    quotes_verified integer NOT NULL,
    extraction_version character varying(64) NOT NULL,
    model_provider character varying(64),
    model character varying(255),
    analytics_task_id uuid,
    error_code character varying(64),
    created_by_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_customer_voice_runs_trigger CHECK (trigger IN ('manual', 'scheduled') AND ((trigger = 'scheduled') = (scheduled_for IS NOT NULL))),
    CONSTRAINT ck_customer_voice_runs_status CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
    CONSTRAINT ck_customer_voice_runs_stage CHECK (stage IS NULL OR stage IN ('searching', 'reading', 'grouping', 'matching')),
    CONSTRAINT ck_customer_voice_runs_depth CHECK (depth IN ('quick', 'standard', 'deep')),
    CONSTRAINT ck_customer_voice_runs_credits CHECK (estimated_credits >= 0 AND (charged_credits IS NULL OR (charged_credits >= 0 AND charged_credits <= estimated_credits))),
    CONSTRAINT ck_customer_voice_runs_counts CHECK (cost_microusd >= 0 AND searches >= 0 AND pages_planned >= 0 AND pages_read >= 0 AND pages_reused >= 0 AND objections >= 0 AND new_objections >= 0 AND quotes_verified >= 0 AND quotes_total >= quotes_verified)
);

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT uq_customer_voice_runs_ws_project_id UNIQUE (workspace_id, project_id, id);

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT uq_customer_voice_runs_occurrence UNIQUE (schedule_id, scheduled_for);

CREATE UNIQUE INDEX uq_customer_voice_runs_active ON public.customer_voice_runs USING btree (project_id) WHERE (status IN ('queued', 'running'));

CREATE INDEX ix_customer_voice_runs_project_created ON public.customer_voice_runs USING btree (workspace_id, project_id, created_at DESC, id DESC);

CREATE INDEX ix_customer_voice_runs_platform_call_id ON public.customer_voice_runs USING btree (platform_call_id) WHERE (platform_call_id IS NOT NULL);

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_schedule_fkey FOREIGN KEY (workspace_id, project_id, schedule_id) REFERENCES public.customer_voice_schedules(workspace_id, project_id, id) ON DELETE SET NULL (schedule_id);

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_platform_call_id_fkey FOREIGN KEY (platform_call_id) REFERENCES public.platform_calls(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_analytics_task_id_fkey FOREIGN KEY (analytics_task_id) REFERENCES public.analytics_tasks(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_voice_runs
    ADD CONSTRAINT customer_voice_runs_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.customer_voice_pages (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    url character varying(2048) NOT NULL,
    url_hash character varying(64) NOT NULL,
    domain character varying(255) NOT NULL,
    source_type character varying(16) NOT NULL,
    classification character varying(16) NOT NULL,
    title character varying(512) NOT NULL,
    published_at timestamp with time zone,
    char_count integer NOT NULL,
    fetched_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_customer_voice_pages_source_type CHECK (source_type IN ('review_site', 'forum', 'blog', 'social', 'video', 'reddit')),
    CONSTRAINT ck_customer_voice_pages_classification CHECK (classification IN ('domain_table', 'model')),
    CONSTRAINT ck_customer_voice_pages_chars CHECK (char_count >= 0)
);

ALTER TABLE ONLY public.customer_voice_pages
    ADD CONSTRAINT customer_voice_pages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_voice_pages
    ADD CONSTRAINT uq_customer_voice_pages_ws_project_id UNIQUE (workspace_id, project_id, id);

CREATE INDEX ix_customer_voice_pages_reuse ON public.customer_voice_pages USING btree (workspace_id, project_id, fetched_at DESC);

ALTER TABLE ONLY public.customer_voice_pages
    ADD CONSTRAINT customer_voice_pages_run_fkey FOREIGN KEY (workspace_id, project_id, run_id) REFERENCES public.customer_voice_runs(workspace_id, project_id, id) ON DELETE CASCADE;

CREATE TABLE public.customer_voice_run_pages (
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    page_id uuid NOT NULL,
    reused boolean NOT NULL
);

ALTER TABLE ONLY public.customer_voice_run_pages
    ADD CONSTRAINT customer_voice_run_pages_pkey PRIMARY KEY (run_id, page_id);

CREATE INDEX ix_customer_voice_run_pages_page ON public.customer_voice_run_pages USING btree (workspace_id, project_id, page_id);

ALTER TABLE ONLY public.customer_voice_run_pages
    ADD CONSTRAINT customer_voice_run_pages_run_fkey FOREIGN KEY (workspace_id, project_id, run_id) REFERENCES public.customer_voice_runs(workspace_id, project_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_run_pages
    ADD CONSTRAINT customer_voice_run_pages_page_fkey FOREIGN KEY (workspace_id, project_id, page_id) REFERENCES public.customer_voice_pages(workspace_id, project_id, id) ON DELETE CASCADE;

CREATE TABLE public.customer_voice_praise_groups (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.customer_voice_praise_groups
    ADD CONSTRAINT customer_voice_praise_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_voice_praise_groups
    ADD CONSTRAINT uq_customer_voice_praise_groups_ws_project_id UNIQUE (workspace_id, project_id, id);

CREATE UNIQUE INDEX uq_customer_voice_praise_group_name ON public.customer_voice_praise_groups USING btree (project_id, lower((name)::text));

ALTER TABLE ONLY public.customer_voice_praise_groups
    ADD CONSTRAINT customer_voice_praise_groups_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

CREATE TABLE public.customer_voice_mentions (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    page_id uuid NOT NULL,
    kind character varying(16) NOT NULL,
    objection_group_id uuid,
    praise_group_id uuid,
    quote character varying(1000) NOT NULL,
    rank integer NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_customer_voice_mentions_kind CHECK (
        (kind = 'objection' AND objection_group_id IS NOT NULL AND praise_group_id IS NULL)
        OR (kind = 'praise' AND praise_group_id IS NOT NULL AND objection_group_id IS NULL)
        OR (kind = 'phrase' AND objection_group_id IS NULL AND praise_group_id IS NULL)
    ),
    CONSTRAINT ck_customer_voice_mentions_rank CHECK (rank >= 0)
);

ALTER TABLE ONLY public.customer_voice_mentions
    ADD CONSTRAINT customer_voice_mentions_pkey PRIMARY KEY (id);

CREATE INDEX ix_customer_voice_mentions_run ON public.customer_voice_mentions USING btree (workspace_id, project_id, run_id, kind);

CREATE INDEX ix_customer_voice_mentions_objection_group ON public.customer_voice_mentions USING btree (workspace_id, project_id, objection_group_id) WHERE (objection_group_id IS NOT NULL);

CREATE INDEX ix_customer_voice_mentions_page ON public.customer_voice_mentions USING btree (workspace_id, project_id, page_id);

ALTER TABLE ONLY public.customer_voice_mentions
    ADD CONSTRAINT customer_voice_mentions_run_fkey FOREIGN KEY (workspace_id, project_id, run_id) REFERENCES public.customer_voice_runs(workspace_id, project_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_mentions
    ADD CONSTRAINT customer_voice_mentions_page_fkey FOREIGN KEY (workspace_id, project_id, page_id) REFERENCES public.customer_voice_pages(workspace_id, project_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_mentions
    ADD CONSTRAINT customer_voice_mentions_objection_group_fkey FOREIGN KEY (workspace_id, project_id, objection_group_id) REFERENCES public.probe_objection_groups(workspace_id, project_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_voice_mentions
    ADD CONSTRAINT customer_voice_mentions_praise_group_fkey FOREIGN KEY (workspace_id, project_id, praise_group_id) REFERENCES public.customer_voice_praise_groups(workspace_id, project_id, id) ON DELETE CASCADE;

REVOKE UPDATE, DELETE ON
    public.customer_voice_pages,
    public.customer_voice_run_pages
FROM citeladder_app;
