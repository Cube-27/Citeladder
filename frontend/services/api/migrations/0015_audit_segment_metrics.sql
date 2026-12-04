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
