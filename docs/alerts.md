# Alerts

Owner of alert rules, their evaluation and delivery
([alerts module](../frontend/services/api/src/alerts/), rules and defaults in
[config](../frontend/services/api/src/config/alerts.json)). The settings screen is
**Settings → Alerts**.

## Rules

Ten rule kinds: visibility drop, share-of-voice drop, new competitor, negative
sentiment rise, contradicted fact, new objection, AI crawler errors, stalled log
source, failed run (audit, probe or Customer voice) and failed crawl. Each
project overrides a rule's `enabled` flag and, for the four rules that take
one, its threshold in points or percent (0–100). A rule with no saved row uses
the config default, so changing a default moves every project that has not
saved that rule. A rule without a threshold refuses one (422).

Recipients are per project: workspace members by email and the workspace Slack
webhook. With no recipients an alert is still recorded, and nothing is sent.

## Evaluation

Evaluation reads persisted projections only: metric snapshots, observed
competitor candidates, entity sentiments, claim verdicts with their overrides,
objection groups, crawl and log-source rows and the daily bot rollup. It never
crawls, syncs or calls a model. A lifecycle end enqueues one `alert_evaluation`
task per source (`triggers.ts`):

- an audit or probe reaching a terminal status (`audits/state.ts`);
- perception classification and fact verification, coalesced per audit and
  delayed by `perception_settle_seconds` so one alert covers the batch;
- a probe launch's labelling, a Customer voice run's end, a failed crawl;
- a crawl-log rollup and a log source marked stalled, coalesced per project.

Trends compare an answered audit with the previous answered audit of the same
scope. Sentiment needs `sentiment_min_assessed` assessed mentions on both
sides; crawler errors need `crawler_errors_min_requests` requests on the latest
rollup day.

## Dedupe and delivery

`alerts` is append-only. `uq_alerts_dedupe` (workspace, project,
`dedupe_key`) makes evaluation idempotent: a trend or failure keys on its source,
a subject alert (competitors, contradicted facts, objections) keys on its subject
set and skips subjects an earlier alert on the same source already named. Each
audit writes its own competitor candidates, so a candidate whose domain or name
an earlier audit of the project already produced is not new and never alerts. The
alert, one `alert_deliveries` row per recipient and one `alert_delivery` task
(idempotency key: the alert id) commit together.

The delivery task sends every `pending` or `failed` delivery and throws while
any fails, so the queue retries it with backoff up to `task_max_attempts`. Email
goes through the Resend sender with the delivery id as its idempotency key, so a
retry never sends twice. Slack has no idempotency key: a post that reached Slack
but whose response was lost can be posted again on retry. A delivery is
`skipped` when mail is not configured, the user left the workspace or the
address is reserved.

## Slack webhook

One per workspace, set and removed by roles with `manage_credentials`. It must
be an `https://hooks.slack.com/services/…` URL without credentials, query or
fragment; it is stored encrypted with the settings encryption key and checked
again before each post, which refuses redirects. No read returns it: settings
return only `webhook_set`.
