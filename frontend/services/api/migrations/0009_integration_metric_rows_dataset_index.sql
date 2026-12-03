CREATE INDEX ix_integration_metric_rows_project_dataset ON public.integration_metric_rows USING btree (project_id, dataset, property_ref, resync_seq, date);
