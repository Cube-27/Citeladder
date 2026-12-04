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
