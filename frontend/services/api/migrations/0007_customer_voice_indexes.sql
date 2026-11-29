CREATE INDEX ix_customer_voice_runs_analytics_task_id ON public.customer_voice_runs USING btree (analytics_task_id) WHERE (analytics_task_id IS NOT NULL);
CREATE INDEX ix_customer_voice_runs_schedule ON public.customer_voice_runs USING btree (workspace_id, project_id, schedule_id);
