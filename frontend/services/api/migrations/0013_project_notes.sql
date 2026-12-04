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
