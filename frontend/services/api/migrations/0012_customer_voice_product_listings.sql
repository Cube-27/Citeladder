CREATE TABLE public.customer_voice_product_listings (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    product_id uuid NOT NULL,
    product_name character varying(512) NOT NULL,
    product_url character varying(2048) NOT NULL,
    product_rank integer NOT NULL,
    channel_kind character varying(16) NOT NULL,
    channel_domain character varying(255) NOT NULL,
    channel_name character varying(255) NOT NULL,
    channel_rank integer NOT NULL,
    outcome character varying(16) NOT NULL,
    url character varying(2048),
    review_count integer,
    rating double precision,
    evidence character varying(512) NOT NULL,
    fetched_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_customer_voice_product_listings_channel_kind CHECK (channel_kind IN ('brand_site', 'marketplace')),
    CONSTRAINT ck_customer_voice_product_listings_outcome CHECK (outcome IN ('listed', 'not_listed', 'unavailable')),
    CONSTRAINT ck_customer_voice_product_listings_listed CHECK ((outcome = 'listed') = (url IS NOT NULL AND fetched_at IS NOT NULL)),
    CONSTRAINT ck_customer_voice_product_listings_figures CHECK ((outcome = 'listed' OR (review_count IS NULL AND rating IS NULL AND evidence = '')) AND (review_count IS NULL OR review_count >= 0) AND (rating IS NULL OR (rating >= 0 AND rating <= 5))),
    CONSTRAINT ck_customer_voice_product_listings_ranks CHECK (product_rank >= 0 AND channel_rank >= 0)
);

ALTER TABLE ONLY public.customer_voice_product_listings
    ADD CONSTRAINT customer_voice_product_listings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_voice_product_listings
    ADD CONSTRAINT uq_customer_voice_product_listings_cell UNIQUE (run_id, product_id, channel_rank);

CREATE INDEX ix_customer_voice_product_listings_run ON public.customer_voice_product_listings USING btree (workspace_id, project_id, run_id);

ALTER TABLE ONLY public.customer_voice_product_listings
    ADD CONSTRAINT customer_voice_product_listings_run_fkey FOREIGN KEY (workspace_id, project_id, run_id) REFERENCES public.customer_voice_runs(workspace_id, project_id, id) ON DELETE CASCADE;

REVOKE UPDATE, DELETE ON public.customer_voice_product_listings FROM citeladder_app;
