CREATE TABLE public.agent_connector_clients (
    id uuid NOT NULL,
    connector_id character varying(64) NOT NULL,
    issuer character varying(512) NOT NULL,
    resource character varying(512) NOT NULL,
    authorization_endpoint character varying(2048) NOT NULL,
    token_endpoint character varying(2048) NOT NULL,
    revocation_endpoint character varying(2048),
    redirect_uri character varying(512) NOT NULL,
    client_id character varying(512) NOT NULL,
    client_secret_encrypted text NOT NULL,
    created_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.agent_connector_clients
    ADD CONSTRAINT agent_connector_clients_pkey PRIMARY KEY (id);

CREATE INDEX ix_agent_connector_clients_lookup ON public.agent_connector_clients USING btree (connector_id, issuer, redirect_uri, created_at DESC);

CREATE TABLE public.agent_connector_enablements (
    workspace_id uuid NOT NULL,
    connector_id character varying(64) NOT NULL,
    enabled_by uuid,
    created_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.agent_connector_enablements
    ADD CONSTRAINT agent_connector_enablements_pkey PRIMARY KEY (workspace_id, connector_id);

ALTER TABLE ONLY public.agent_connector_enablements
    ADD CONSTRAINT agent_connector_enablements_workspace_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.agent_connector_enablements
    ADD CONSTRAINT agent_connector_enablements_user_fkey FOREIGN KEY (enabled_by) REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE public.agent_connector_grants (
    id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    connector_id character varying(64) NOT NULL,
    client_ref uuid NOT NULL,
    status character varying(24) NOT NULL,
    access_token_encrypted text NOT NULL,
    refresh_token_encrypted text NOT NULL,
    token_expires_at timestamp with time zone,
    token_revision integer NOT NULL,
    refresh_claim_id uuid,
    refresh_claim_expires_at timestamp with time zone,
    granted_scopes jsonb,
    tools jsonb NOT NULL,
    tools_fetched_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_agent_connector_grants_status CHECK ((status IN ('connected', 'needs_reauth'))),
    CONSTRAINT ck_agent_connector_grants_tools CHECK (jsonb_typeof(tools) = 'array'),
    CONSTRAINT ck_agent_connector_grants_revision CHECK (token_revision >= 0)
);

ALTER TABLE ONLY public.agent_connector_grants
    ADD CONSTRAINT agent_connector_grants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_connector_grants
    ADD CONSTRAINT uq_agent_connector_grants_member UNIQUE (workspace_id, user_id, connector_id);

ALTER TABLE ONLY public.agent_connector_grants
    ADD CONSTRAINT agent_connector_grants_member_fkey FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.agent_connector_grants
    ADD CONSTRAINT agent_connector_grants_client_fkey FOREIGN KEY (client_ref) REFERENCES public.agent_connector_clients(id);

CREATE INDEX ix_agent_connector_grants_client ON public.agent_connector_grants USING btree (client_ref);

CREATE TABLE public.agent_connector_oauth_states (
    id uuid NOT NULL,
    state_hash character varying(64) NOT NULL,
    browser_nonce_hash character varying(64) NOT NULL,
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    connector_id character varying(64) NOT NULL,
    client_ref uuid NOT NULL,
    code_verifier_encrypted text NOT NULL,
    return_to character varying(512),
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.agent_connector_oauth_states
    ADD CONSTRAINT agent_connector_oauth_states_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_connector_oauth_states
    ADD CONSTRAINT uq_agent_connector_oauth_states_state UNIQUE (state_hash);

CREATE INDEX ix_agent_connector_oauth_states_member ON public.agent_connector_oauth_states USING btree (workspace_id, user_id);

ALTER TABLE ONLY public.agent_connector_oauth_states
    ADD CONSTRAINT agent_connector_oauth_states_member_fkey FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.agent_connector_oauth_states
    ADD CONSTRAINT agent_connector_oauth_states_client_fkey FOREIGN KEY (client_ref) REFERENCES public.agent_connector_clients(id) ON DELETE CASCADE;

-- Connector writes and the composer

CREATE TABLE public.agent_connector_tool_allows (
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    connector_id character varying(64) NOT NULL,
    tool_name character varying(64) NOT NULL,
    created_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY public.agent_connector_tool_allows
    ADD CONSTRAINT agent_connector_tool_allows_pkey PRIMARY KEY (workspace_id, user_id, connector_id, tool_name);

ALTER TABLE ONLY public.agent_connector_tool_allows
    ADD CONSTRAINT agent_connector_tool_allows_member_fkey FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE;

ALTER TABLE public.agent_chats
    ADD COLUMN connectors_off jsonb DEFAULT '[]'::jsonb NOT NULL,
    ADD CONSTRAINT ck_agent_chats_connectors_off CHECK (jsonb_typeof(connectors_off) = 'array');
