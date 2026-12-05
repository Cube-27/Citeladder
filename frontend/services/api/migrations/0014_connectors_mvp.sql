ALTER TABLE public.commerce_products
    ADD COLUMN image_count integer,
    ADD CONSTRAINT ck_commerce_products_image_count CHECK (image_count IS NULL OR image_count >= 0);

-- GA4 AI-referral revenue: landing revenue and item revenue per day

ALTER TABLE public.ai_referral_landing_daily ADD COLUMN purchase_revenue double precision;

CREATE TABLE public.ga4_item_revenue_days (
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    reporting_date date NOT NULL,
    complete boolean NOT NULL,
    currency_code character varying(3),
    item_rows integer NOT NULL,
    formula_version character varying(64) NOT NULL,
    CONSTRAINT ck_ga4_item_revenue_days_item_rows CHECK (item_rows >= 0)
);

ALTER TABLE ONLY public.ga4_item_revenue_days
    ADD CONSTRAINT ga4_item_revenue_days_pkey PRIMARY KEY (workspace_id, project_id, reporting_date);

ALTER TABLE ONLY public.ga4_item_revenue_days
    ADD CONSTRAINT ga4_item_revenue_days_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

CREATE TABLE public.ga4_item_revenue_daily (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    reporting_date date NOT NULL,
    item_id character varying(2048) NOT NULL,
    ai_item_revenue double precision NOT NULL,
    ai_items_purchased double precision NOT NULL,
    source_metric_row_ids jsonb NOT NULL,
    formula_version character varying(64) NOT NULL,
    CONSTRAINT ck_ga4_item_revenue_daily_item_id_key_bytes CHECK (octet_length((item_id)::text) <= 2048)
);

ALTER TABLE ONLY public.ga4_item_revenue_daily
    ADD CONSTRAINT ga4_item_revenue_daily_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ga4_item_revenue_daily
    ADD CONSTRAINT uq_ga4_item_revenue_daily_grain UNIQUE (workspace_id, project_id, reporting_date, item_id);

ALTER TABLE ONLY public.ga4_item_revenue_daily
    ADD CONSTRAINT ga4_item_revenue_daily_day_fkey FOREIGN KEY (workspace_id, project_id, reporting_date) REFERENCES public.ga4_item_revenue_days(workspace_id, project_id, reporting_date) ON DELETE CASCADE;

-- bigcommerce: catalog source and token connections
ALTER TABLE public.commerce_csv_imports DROP CONSTRAINT ck_commerce_csv_imports_format;
ALTER TABLE public.commerce_csv_imports
    ADD CONSTRAINT ck_commerce_csv_imports_format CHECK ((source_format IN ('csv', 'merchant_center', 'shopify', 'bigcommerce')));

ALTER TABLE public.integration_oauth_grants DROP CONSTRAINT uq_integration_grant_ws_transport;
CREATE UNIQUE INDEX uq_integration_grant_ws_transport ON public.integration_oauth_grants USING btree (workspace_id, transport) WHERE ((transport)::text <> 'bigcommerce_token'::text);

CREATE UNIQUE INDEX ix_integration_connections_store ON public.integration_connections USING btree (workspace_id, account_ref) WHERE ((provider)::text = 'bigcommerce'::text);

-- merchant-center: product statuses and item-level issues
ALTER TABLE ONLY public.commerce_products
    ADD CONSTRAINT uq_commerce_products_scope_id UNIQUE (workspace_id, project_id, id);

CREATE TABLE public.merchant_center_product_statuses (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    sync_run_id uuid NOT NULL,
    source_artifact_id uuid NOT NULL,
    product_id uuid,
    account_ref character varying(64) NOT NULL,
    merchant_product_name character varying(1024) NOT NULL,
    offer_id character varying(512) NOT NULL,
    destinations jsonb NOT NULL,
    issues jsonb NOT NULL,
    issue_count integer NOT NULL,
    importer_version character varying(64) NOT NULL,
    observed_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_merchant_center_product_statuses_json CHECK (jsonb_typeof(destinations) = 'array' AND jsonb_typeof(issues) = 'array'),
    CONSTRAINT ck_merchant_center_product_statuses_issue_count CHECK (issue_count = jsonb_array_length(issues)),
    CONSTRAINT ck_merchant_center_product_statuses_name_key_bytes CHECK (octet_length((merchant_product_name)::text) <= 2048)
);

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT merchant_center_product_statuses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT uq_merchant_center_product_statuses_run_product UNIQUE (sync_run_id, merchant_product_name);

CREATE INDEX ix_merchant_center_product_statuses_latest ON public.merchant_center_product_statuses USING btree (workspace_id, project_id, observed_at DESC);

CREATE INDEX ix_merchant_center_product_statuses_product ON public.merchant_center_product_statuses USING btree (workspace_id, project_id, sync_run_id, product_id);

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT merchant_center_product_statuses_project_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT merchant_center_product_statuses_run_fkey FOREIGN KEY (workspace_id, sync_run_id) REFERENCES public.integration_sync_runs(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT merchant_center_product_statuses_artifact_fkey FOREIGN KEY (workspace_id, source_artifact_id) REFERENCES public.integration_import_artifacts(workspace_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.merchant_center_product_statuses
    ADD CONSTRAINT merchant_center_product_statuses_product_fkey FOREIGN KEY (workspace_id, project_id, product_id) REFERENCES public.commerce_products(workspace_id, project_id, id) ON DELETE CASCADE;

REVOKE UPDATE, DELETE ON public.merchant_center_product_statuses FROM citeladder_app;
