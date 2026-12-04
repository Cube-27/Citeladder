CREATE TABLE public.rank_keywords (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    keyword character varying(700) NOT NULL,
    keyword_key character varying(700) NOT NULL,
    market_id uuid,
    device character varying(8) NOT NULL,
    created_by_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    stopped_at timestamp with time zone,
    CONSTRAINT ck_rank_keywords_device CHECK (device IN ('desktop', 'mobile')),
    CONSTRAINT ck_rank_keywords_keyword CHECK (btrim(keyword) <> '' AND keyword_key <> '' AND octet_length(keyword_key) <= 2048)
);

ALTER TABLE ONLY public.rank_keywords
    ADD CONSTRAINT rank_keywords_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rank_keywords
    ADD CONSTRAINT uq_rank_keywords_ws_project_id UNIQUE (workspace_id, project_id, id);

ALTER TABLE ONLY public.rank_keywords
    ADD CONSTRAINT uq_rank_keywords_target UNIQUE NULLS NOT DISTINCT (workspace_id, project_id, market_id, device, keyword_key);

ALTER TABLE ONLY public.rank_keywords
    ADD CONSTRAINT rank_keywords_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rank_keywords
    ADD CONSTRAINT rank_keywords_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.rank_checks (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    keyword_id uuid NOT NULL,
    audit_id uuid NOT NULL,
    task_id uuid NOT NULL,
    artifact_id uuid,
    outcome character varying(16) NOT NULL,
    error_code character varying(64) NOT NULL,
    "position" integer,
    url character varying(2048),
    competitor_positions jsonb NOT NULL,
    aio_present boolean,
    aio_cited boolean,
    aio_cited_url character varying(2048),
    location_code integer NOT NULL,
    language_code character varying(16) NOT NULL,
    device character varying(8) NOT NULL,
    serp_depth integer NOT NULL,
    parser_version character varying(64) NOT NULL,
    checked_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_rank_checks_outcome CHECK (
        (outcome = 'observed' AND error_code = '' AND artifact_id IS NOT NULL AND aio_present IS NOT NULL
            AND (aio_present IS TRUE OR aio_cited IS NULL) AND (aio_present IS NOT TRUE OR aio_cited IS NOT NULL))
        OR (outcome = 'failed' AND error_code <> '' AND "position" IS NULL AND aio_present IS NULL AND aio_cited IS NULL)
    ),
    CONSTRAINT ck_rank_checks_position CHECK ("position" IS NULL OR ("position" >= 1 AND "position" <= serp_depth)),
    CONSTRAINT ck_rank_checks_url CHECK (("position" IS NULL) = (url IS NULL)),
    CONSTRAINT ck_rank_checks_cited_url CHECK ((aio_cited IS TRUE) = (aio_cited_url IS NOT NULL)),
    CONSTRAINT ck_rank_checks_device CHECK (device IN ('desktop', 'mobile'))
);

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT rank_checks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT uq_rank_checks_task UNIQUE (task_id);

CREATE INDEX ix_rank_checks_keyword ON public.rank_checks USING btree (workspace_id, project_id, keyword_id, checked_at DESC, id DESC);

CREATE INDEX ix_rank_checks_artifact ON public.rank_checks USING btree (workspace_id, artifact_id);

CREATE INDEX ix_rank_checks_project_created ON public.rank_checks USING btree (workspace_id, project_id, created_at DESC, id DESC);

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT rank_checks_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT rank_checks_keyword_fkey FOREIGN KEY (workspace_id, project_id, keyword_id) REFERENCES public.rank_keywords(workspace_id, project_id, id);

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT rank_checks_task_fkey FOREIGN KEY (workspace_id, project_id, audit_id, task_id) REFERENCES public.audit_tasks(workspace_id, project_id, audit_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rank_checks
    ADD CONSTRAINT rank_checks_artifact_fkey FOREIGN KEY (workspace_id, artifact_id) REFERENCES public.raw_response_artifacts(workspace_id, id) ON DELETE CASCADE;

REVOKE UPDATE, DELETE ON public.rank_checks FROM citeladder_app;
