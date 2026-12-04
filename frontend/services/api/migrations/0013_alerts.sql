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
