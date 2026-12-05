CREATE TABLE public.project_alert_rules (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    rule_kind character varying(32) NOT NULL,
    enabled boolean NOT NULL,
    threshold double precision,
    updated_by_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_project_alert_rules_kind CHECK (rule_kind IN ('visibility_drop', 'share_of_voice_drop', 'new_competitor', 'sentiment_shift', 'contradicted_fact', 'new_objection', 'crawler_errors', 'log_source_stalled', 'run_failed', 'crawl_failed')),
    CONSTRAINT ck_project_alert_rules_threshold CHECK (threshold IS NULL OR (threshold >= 0 AND threshold <= 100))
);

ALTER TABLE ONLY public.project_alert_rules
    ADD CONSTRAINT project_alert_rules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.project_alert_rules
    ADD CONSTRAINT uq_project_alert_rules_kind UNIQUE (workspace_id, project_id, rule_kind);

ALTER TABLE ONLY public.project_alert_rules
    ADD CONSTRAINT project_alert_rules_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_alert_rules
    ADD CONSTRAINT project_alert_rules_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.project_alert_recipients (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    channel character varying(16) NOT NULL,
    user_id uuid,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_project_alert_recipients_channel CHECK (
        CASE channel
            WHEN 'email' THEN user_id IS NOT NULL
            WHEN 'slack' THEN user_id IS NULL
            ELSE false
        END
    )
);

ALTER TABLE ONLY public.project_alert_recipients
    ADD CONSTRAINT project_alert_recipients_pkey PRIMARY KEY (id);

CREATE UNIQUE INDEX uq_project_alert_recipients_target ON public.project_alert_recipients USING btree (workspace_id, project_id, channel, user_id) NULLS NOT DISTINCT;

ALTER TABLE ONLY public.project_alert_recipients
    ADD CONSTRAINT project_alert_recipients_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_alert_recipients
    ADD CONSTRAINT project_alert_recipients_member_fkey FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE;

CREATE TABLE public.workspace_alert_webhooks (
    workspace_id uuid NOT NULL,
    webhook_url_encrypted text NOT NULL,
    updated_by_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.workspace_alert_webhooks
    ADD CONSTRAINT workspace_alert_webhooks_pkey PRIMARY KEY (workspace_id);

ALTER TABLE ONLY public.workspace_alert_webhooks
    ADD CONSTRAINT workspace_alert_webhooks_workspace_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.workspace_alert_webhooks
    ADD CONSTRAINT workspace_alert_webhooks_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.alerts (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    rule_kind character varying(32) NOT NULL,
    source_kind character varying(32) NOT NULL,
    source_id uuid NOT NULL,
    dedupe_key character varying(255) NOT NULL,
    subject_ids jsonb NOT NULL,
    detail jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_alerts_rule_kind CHECK (rule_kind IN ('visibility_drop', 'share_of_voice_drop', 'new_competitor', 'sentiment_shift', 'contradicted_fact', 'new_objection', 'crawler_errors', 'log_source_stalled', 'run_failed', 'crawl_failed')),
    CONSTRAINT ck_alerts_source_kind CHECK (source_kind IN ('audit', 'probe_launch', 'customer_voice_run', 'site_crawl', 'crawl_log_source', 'crawl_logs')),
    CONSTRAINT ck_alerts_subject_ids CHECK (jsonb_typeof(subject_ids) = 'array'),
    CONSTRAINT ck_alerts_detail CHECK (jsonb_typeof(detail) = 'object')
);

ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT alerts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT uq_alerts_dedupe UNIQUE (workspace_id, project_id, dedupe_key);

ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT uq_alerts_ws_project_id UNIQUE (workspace_id, project_id, id);

CREATE INDEX ix_alerts_source ON public.alerts USING btree (workspace_id, project_id, rule_kind, source_id);

ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT alerts_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

CREATE TABLE public.alert_deliveries (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    alert_id uuid NOT NULL,
    channel character varying(16) NOT NULL,
    user_id uuid,
    status character varying(16) NOT NULL,
    attempt_count integer NOT NULL,
    error_code character varying(64) NOT NULL,
    sent_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_alert_deliveries_channel CHECK (
        CASE channel
            WHEN 'email' THEN user_id IS NOT NULL
            WHEN 'slack' THEN user_id IS NULL
            ELSE false
        END
    ),
    CONSTRAINT ck_alert_deliveries_status CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
    CONSTRAINT ck_alert_deliveries_sent CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
    CONSTRAINT ck_alert_deliveries_attempts CHECK (attempt_count >= 0)
);

ALTER TABLE ONLY public.alert_deliveries
    ADD CONSTRAINT alert_deliveries_pkey PRIMARY KEY (id);

CREATE UNIQUE INDEX uq_alert_deliveries_target ON public.alert_deliveries USING btree (workspace_id, alert_id, channel, user_id) NULLS NOT DISTINCT;

ALTER TABLE ONLY public.alert_deliveries
    ADD CONSTRAINT alert_deliveries_alert_fkey FOREIGN KEY (workspace_id, project_id, alert_id) REFERENCES public.alerts(workspace_id, project_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.alert_deliveries
    ADD CONSTRAINT alert_deliveries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

REVOKE UPDATE, DELETE ON public.alerts FROM citeladder_app;

CREATE TABLE public.project_notes (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    noted_on date NOT NULL,
    text character varying(280) NOT NULL,
    author_user_id uuid,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_project_notes_text CHECK (length(btrim((text)::text)) > 0)
);

ALTER TABLE ONLY public.project_notes
    ADD CONSTRAINT project_notes_pkey PRIMARY KEY (id);

CREATE INDEX ix_project_notes_project_noted_on ON public.project_notes USING btree (workspace_id, project_id, noted_on);

CREATE INDEX ix_project_notes_author_user_id ON public.project_notes USING btree (author_user_id);

ALTER TABLE ONLY public.project_notes
    ADD CONSTRAINT project_notes_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project_notes
    ADD CONSTRAINT project_notes_author_user_id_fkey FOREIGN KEY (author_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE public.audit_prompt_snapshots
    ADD COLUMN persona character varying(255);

ALTER TABLE public.audit_prompt_snapshots
    ADD CONSTRAINT ck_audit_prompt_snapshots_persona CHECK (persona IS NULL OR length(btrim(persona)) > 0);

ALTER TABLE public.audit_topic_metrics RENAME TO audit_segment_metrics;

ALTER TABLE public.audit_segment_metrics RENAME CONSTRAINT audit_topic_metrics_pkey TO audit_segment_metrics_pkey;

ALTER TABLE public.audit_segment_metrics RENAME CONSTRAINT audit_topic_metrics_workspace_id_fkey TO audit_segment_metrics_workspace_id_fkey;

ALTER TABLE public.audit_segment_metrics RENAME CONSTRAINT audit_topic_metrics_workspace_id_project_id_audit_id_fkey TO audit_segment_metrics_audit_fkey;

ALTER INDEX public.ix_audit_topic_metrics_workspace_id RENAME TO ix_audit_segment_metrics_workspace_id;

ALTER TABLE public.audit_segment_metrics
    ALTER COLUMN topic_id DROP NOT NULL,
    ALTER COLUMN topic_name DROP NOT NULL,
    ADD COLUMN persona character varying(255);

ALTER TABLE public.audit_segment_metrics
    DROP CONSTRAINT uq_audit_topic_metric;

ALTER TABLE public.audit_segment_metrics
    ADD CONSTRAINT uq_audit_segment_metric UNIQUE NULLS NOT DISTINCT (audit_id, topic_id, persona);

ALTER TABLE public.audit_segment_metrics
    ADD CONSTRAINT ck_audit_segment_metrics_segment CHECK ((topic_id IS NOT NULL OR persona IS NOT NULL) AND ((topic_id IS NULL) = (topic_name IS NULL)));

CREATE INDEX ix_audit_segment_metrics_persona ON public.audit_segment_metrics USING btree (workspace_id, project_id, persona) WHERE persona IS NOT NULL;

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

CREATE TABLE public.page_meta_suggestions (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    site_url_id uuid NOT NULL,
    rule_id character varying(64) NOT NULL,
    status character varying(16) NOT NULL,
    task_id uuid NOT NULL,
    source_crawl_id uuid NOT NULL,
    source_value text,
    suggestion text,
    model character varying(255),
    input_hash character(64),
    error_code character varying(64) NOT NULL,
    requested_by_user_id uuid,
    requested_at timestamp with time zone NOT NULL,
    generated_at timestamp with time zone,
    CONSTRAINT ck_page_meta_suggestions_rule CHECK (rule_id IN ('technical.title_present', 'technical.title_length', 'technical.meta_description_present', 'technical.meta_description_length')),
    CONSTRAINT ck_page_meta_suggestions_status CHECK (
        CASE status
            WHEN 'pending' THEN suggestion IS NULL AND generated_at IS NULL AND error_code = ''
            WHEN 'ready' THEN suggestion IS NOT NULL AND generated_at IS NOT NULL AND model IS NOT NULL AND input_hash IS NOT NULL AND error_code = ''
            WHEN 'failed' THEN suggestion IS NULL AND error_code <> ''
            ELSE false
        END IS TRUE
    ),
    CONSTRAINT ck_page_meta_suggestions_text CHECK (suggestion IS NULL OR char_length(suggestion) BETWEEN 1 AND 1000),
    CONSTRAINT ck_page_meta_suggestions_source CHECK (source_value IS NULL OR char_length(source_value) <= 4000)
);

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT page_meta_suggestions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT uq_page_meta_suggestions_page_rule UNIQUE (workspace_id, project_id, site_url_id, rule_id);

CREATE INDEX ix_page_meta_suggestions_task ON public.page_meta_suggestions USING btree (workspace_id, task_id) WHERE (status = 'pending');

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT page_meta_suggestions_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT page_meta_suggestions_site_url_fkey FOREIGN KEY (site_url_id, project_id, workspace_id) REFERENCES public.site_urls(id, project_id, workspace_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT page_meta_suggestions_crawl_fkey FOREIGN KEY (source_crawl_id, project_id, workspace_id) REFERENCES public.site_crawls(id, project_id, workspace_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.page_meta_suggestions
    ADD CONSTRAINT page_meta_suggestions_requested_by_fkey FOREIGN KEY (requested_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;
