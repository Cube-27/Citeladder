# AI Traffic and Crawl Logs

## Responsibility

This owner maintains customer-supplied crawl evidence, source credentials,
coverage, persisted crawler reads and the `/ai-traffic` screen. The
[connected-data owner](integrations-traffic-analytics.md) retains GA4 referral
observations, projections, tasks and `analytics/ai-referrals.ts`. The existing
`read_ai_referrals` MCP tool adds landing pages, quality and comparisons.
[Site Health](site-health.md) owns robots acquisition and crawlability; a request observation does not
establish that a crawler is allowed by robots policy.

Overview shows recognized automated **requests**, GA4 **sessions**, and
citations of the business's own pages **observed in CiteLadder's tracked
answers** as separate signals. Activity is a sanitized, paged view within raw
retention. Contract tokens (page
leg states, coverage, reasons, bots, AI sources, GA4 quality flags) reach the
reader only as labels from `lib/ai-traffic/vocabulary.ts`; record IDs are never
shown.

The Overview citation figure is a persisted per-run fact. In its finalizing
transaction, [audit finalization](../frontend/services/api/src/analysis/finalization.ts)
records each run's `owned_citation_count` and the exact `owned_citation_ids`
(every cohort) on the run's workspace/project-scoped `metric_snapshots` row,
beside its analyzer version and source analysis/artifact IDs. The read takes
the fact of each audit scope's newest `completed` run created inside the window
(a preset or explicit dates, in the reporting timezone) and sums the facts. It
never counts citation rows. The response is either `measured`, with a count
(zero included) and each source run's audit ID and analyzer version, or
`not_available`, with reason `no_completed_run` or `not_computed` (a selected
run that has no fact). The screen shows `not_available` as "Not available yet",
never as zero. Explicit dates are arbitrary, so the implementer chose per-run
facts over per-window projections. Selecting the run is a fixed ordering over
persisted keys, so the read resolves no ambiguity.

Pages and the URL panel read the same runs (one selector,
[`citation-runs.ts`](../frontend/services/api/src/ai-traffic/citation-runs.ts))
and the same snapshot's `owned_citation_pages`: per cited page identity
(`url_hash`), its canonical URL and the exact owned citation IDs, written in the
same finalizing transaction. A page's citation leg sums those facts across the
selected runs and keeps the IDs and source audit IDs as provenance. A window
without a completed run is `not_connected`; a selected run without its fact is
`unavailable` with reason `not_computed`; a measured page without citations is
`zero`. Neither read counts citation rows.

A Pages cursor carries the window its first page resolved, so every page of a
preset reads the same dates even when the reporting day rolls over between
requests; a cursor whose window does not span the request's preset (or equal
its explicit dates) is refused.

Crawl collection is **available** when ingestion is enabled for the workspace or
the project already has a source. When it is not, the screen hides the
crawl-only views and controls and says collection is not available yet.
Referral revenue is in the captured property currency. Key events use the
customer's GA4 definition; no key-events/session rate is calculated.

Pages (the Page explorer screen at `/pages`; the API keeps `/ai-traffic/pages`)
separately aggregates Search Console clicks/impressions/position, GA4 organic
sessions, requests, AI-referral sessions/key events, tracked citations and
current Site Health findings to `url_hash` before joining. Search and organic
read the daily `search_console_page_daily` and `organic_landing_daily`
projections, which a full traffic snapshot refresh rewrites over its span in the
same locked transaction, so any window reads them without the fixed snapshot
windows. The search leg is complete only when the window has a reported
`gsc_page_daily` partition and every reported partition can observe zero (a
stored revision and no quality flags beyond revision notes): a page without a
row then reads as zero clicks, otherwise as unknown. Days not yet reported are
left out of that check but keep the leg's coverage partial. Search Console URLs
whose path matches a secret path pattern are dropped, as crawl and landing
paths are. Counts
cannot multiply across bots, sources or citations. Each leg retains connection,
coverage, zero/value, unavailable, unknown or quality-flagged state. Crawl and
referral legs become `non_comparable` on a timezone mismatch. Non-joinable paths
remain folder aggregates. A newer extract awaiting referral publication is
`flagged` (`projection_pending`), so prior counts cannot establish a new zero.
The shared URL panel opens from Pages, referral landing
pages, crawler drill-downs and Site Health detail, with first/last bot observations,
first referrals, citation dates and provenance. Units link to their owning views.
Opened from a crawler drill-down, the panel keeps that crawler (`bot_id`): its
crawl leg and bot observations cover the selected bot only.

Observed crawl coverage is the share of known URLs in the latest terminal Site
Health inventory requested by an AI search/user-fetch bot in the selected window.
It requires complete or declared-complete logs and discloses inventory date,
completeness and sampling. It does not establish indexing coverage.

## Admission and privacy

[`crawl-logs/ingest.ts`](../frontend/services/api/src/crawl-logs/ingest.ts) is
the admission owner for public webhooks and authenticated upload batches.
It bounds compressed and decompressed bodies, validates the source mapping,
uses the [crawler catalog](../frontend/services/api/src/config/crawlers.json)
and its shared UA matcher, enforces host scope and cross-source day overlap,
verifies against persisted IP-range snapshots, then sanitizes identities.
Unmatched, malformed, overlapping and out-of-scope lines are counted, never
stored as requests. A line without the identifying fields (timestamp, path, user
agent) is rejected on its own; the batch is `unsupported_format` only when no
line carries them. Unmatched lines are not a measure of human traffic.

Only path-level identities join: strip query and fragment, canonicalize with
the shared page owner and hash the canonical URL. Public UUID path segments
remain distinct. Configured secret path patterns become redacted,
`non_joinable` observations with a null URL hash and an explicit reason.
Folder/resource aggregates retain those observations with a fixed-length hashed
grain key without asserting an exact page. IPs, full user agents, bodies, cookies and auth headers are never
persisted. IPs are used transiently for verification.

The transaction locks the per-project state and source, rechecks authority,
inserts a receipt and conflict-safe request rows, and admits a delayed,
coalesced `crawl_log_rollup_refresh`. A running or leased task gets a queued
successor. Queued work merges affected reporting dates, and refresh replaces
only those unfrozen days. Inserts use bounded statement sizes within the same
transaction. No provider/model I/O occurs during admission. Request IDs dedupe
across sources on a project/host; without them the hash of mapped original
fields plus source ID collapses identical repeated lines, including distinct
requests that lack distinguishing fields. Receipt replay returns the original
result and spends no accepted-line quota. A retried, already-accepted
`Idempotency-Key`, or upload `upload_id:seq`, skips the attempt quota; other
retries still count.
Empty webhook heartbeats require an explicit unique `Idempotency-Key`; missing
keys return 422. Replaying a key returns its original receipt and timestamp.

Unsupported formats retain a diagnostic receipt with missing fields and return
422, never zero. Authenticated Cloudflare destination probes retain a separate
`destination_validation` receipt; they are not heartbeats or coverage evidence.
The receipt and upload acknowledgement become visible only after commit.

## Sources and uploads

Sources, uploads, receipts, requests, rollups, coverage and state have
workspace/project scope and composite parent FKs. IP-range snapshots are
append-only platform reference data.

Owner/Admin can create, rotate or revoke through
`/api/v1/projects/{project_id}/crawl-logs/sources`. Writes lock current workspace
credential authority and append security events. A webhook's `clw_` credential
contains 32 random bytes, is returned once, and is stored only as a hash and
prefix. Rotation invalidates the old token; revocation retains history and
frees the host. Repeated revocation keeps the first `revoked_at` boundary. One active live source (webhook or pull) per project/host is enforced by PostgreSQL.

Machine ingest lives on the API host `api.citeladder.com` (API-OWNED; see the
[Workers runbook](operations/WORKERS_RUNBOOK.md#api-host-apiciteladdercom)):
`POST /v1/crawl-logs/ingest/{source_id}` with the source's Bearer token, and
`POST /v1/crawl-logs/firehose/{source_id}` for Amazon Data Firehose. The token
identifies its existing authorized workspace/project; no caller-supplied project
can redirect it. The API host's own Worker (`apps/api-host`) forwards only these two routes to the
protected origin, without cookies; the API serves `/v1` routes on that host
alone, and the apex and app hosts refuse them. Browser APIs stay same-origin
`/api/v1`.

Setups: `cloudflare_worker`, `cloudflare_logpush`, `aws_firehose`, `custom`
(webhooks) and `upload`. `aws_firehose` uses preset `cloudfront_v2_json`
(`x-host-header` for scope, never the distribution's `cs(Host)`; `-` is absent;
`date` + `time` UTC fallback; percent-decoded `cs(User-Agent)`) and declares
`buffer_interval_seconds` (60–900) and `declared_filtered` (the generated filter
Lambda, `crawl:firehose-filter`, which makes sampling `filtered`).
[`firehose.ts`](../frontend/services/api/src/crawl-logs/firehose.ts) only
translates: token from `X-Amz-Firehose-Access-Key`, request-ID match, base64
records decoded with a bad record counted as a rejected line, and lines admitted
through `ingest()` in chunks of `max_lines_per_batch` keyed
`firehose:<requestId>:<n>`, so a retry replays without quota spend. It answers
Firehose's JSON contract with 200/400/401/409/413/429/500 and never a redirect;
a 413, which Firehose drops without backup, keeps an `oversize` receipt and stalls
the source.

`gcp_pubsub_pull` is the one `pull` kind: CiteLadder drains a customer's Pub/Sub
subscription (`projects/<p>/subscriptions/<s>`, validated) that a Cloud Logging
sink fills with load balancer and Cloud Run request entries. It holds no token.
Every pull source is read as one reader service account, `citeladder-log-reader`
(`CRAWL_LOG_READER_EMAIL`; empty hides the connector as `pull_unavailable`),
which the API and job service accounts impersonate through IAM Credentials
([`gcp-client.ts`](../frontend/services/api/src/crawl-logs/gcp-client.ts): plain
`fetch`, metadata token → 900 s Pub/Sub token cached until 60 s before expiry;
a failed mint is `unavailable`, never the customer's fault). Because that
identity is shared, a workspace could name another customer's subscription; the
confused deputy is closed by a 26-character base32 nonce generated per source:
[`gcp-verify.ts`](../frontend/services/api/src/crawl-logs/gcp-verify.ts) requires
the subscription label `citeladder-source=<nonce>`, no push/BigQuery/Cloud
Storage delivery and an ack deadline of at least `min_ack_deadline_seconds`.
`POST .../sources/{id}/verify` runs it synchronously (a command, not a read)
and activates the source; the pull task reruns it every
`verification_interval_hours`. A failure stalls the source as
`verification_failed` with `verification_failure`; an unavailable Google
changes nothing, and only a passing check lifts that stall.

`crawl_log_pull` ([`pull.ts`](../frontend/services/api/src/crawl-logs/pull.ts),
lease 300 s through crawl-log `pull_lease_ttl_seconds`) is queued by the tick for verified
live pull sources every `pull_interval_seconds`, and daily while
`verification_failed` or `not_in_plan` holds them. It commits `last_pull_at`,
then loops at most `pull_max_iterations`: pull up to `pull_max_messages` outside
any transaction, map each LogEntry
([`gcp-entry.ts`](../frontend/services/api/src/crawl-logs/gcp-entry.ts), preset
`gcp_log_entry`; unknown resource types and unreadable messages are rejected
lines), admit through `ingest()` keyed `pull:<source>:<first>:<last>`, and
acknowledge only after that commit. A lost acknowledgement redelivers into
request-ID dedupe. An empty pull records a `drained` heartbeat receipt and
`last_drained_at`. Permission denied or a missing subscription stalls as
`verification_failed`; 409/429 admission refusals leave the messages for later.
The sink filter ([`gcp-filter.ts`](../frontend/services/api/src/crawl-logs/gcp-filter.ts))
is generated from the crawler catalog with every pattern RE2-escaped; the source
stores the catalog version it was installed with, the row asks for an update
when the catalog changes, and `POST .../sources/{id}/filter-confirmation`
records the update. `crawl:gcp-filter --check` keeps the docs guide's copy
current.

Sources show `state` `active`, `awaiting_verification` (a pull source never
verified), `stalled` or `revoked`. `stall_reason` is `no_receipts` (a live
webhook or verified pull source with no accepted receipt for
`stalled_after_hours`, swept by the crawl-log tick while collection is on),
`not_in_plan` (refused for a lapsed plan), `oversize` or `verification_failed`.
An accepted receipt clears any reason except `verification_failed` in the same
transaction. Receipts record decompressed
`bytes_received`; above `received_bytes_per_project_per_day` on the project's
reporting day, admission answers 429 with `Retry-After` to the next day and
keeps one `bytes_ceiling` diagnostic receipt per source and day. Diagnostic
receipts never count as coverage.

Browser uploads stream NDJSON, JSON arrays or Combined, including gzip, in the
format the upload source was created with, validate a bounded header sample
(failing only when no sampled line maps), skip lines without identifying fields,
and locally pre-filter with the catalog. The server
reapplies every admission rule. Upload batches use `upload_id:seq` idempotency
and resume from `last_ack_seq` with the original file name and size; **Resume
upload** offers this after a failure. The admission floor is fixed by the
upload's creation time, so a resumed scan forms the same batches. After
completion the screen polls the source until it has been processed. A completed
zero-match scan still saves client-reported scan dates. Unfinished uploads are
abandoned after the configured interval; accepted rows remain partial evidence.
The client skips lines older than `max_backdate_days` before the upload's
creation and refuses a file with none inside that window; the server clamps the reported scan span to the
admission window and rejects only a span entirely outside it.
The client reports only its scan span and scanned days. The server derives
scanned dates and complete-day flags from the first and last timestamps using
the persisted reporting timezone, and leaves out any day another source on the
host already covers, so completion never fails on an overlap. Declared days do
not become provider-confirmed coverage.

## Coverage, verification and reporting

Coverage is per source/reporting day:

- `complete`: unsampled live collection, active for the whole completed day,
  with bounded receipt gaps, including heartbeats when no requests occur. The
  bound is `max(max_delivery_gap_minutes, ceil(buffer_interval_seconds / 60) + buffered_delivery_grace_minutes)`
  per source, so a Firehose stream is judged against its buffer interval.
  A pull source ([`pull-coverage.ts`](../frontend/services/api/src/crawl-logs/pull-coverage.ts))
  is complete only when it was live all day, every receipt that day carries the
  catalog version of its installed sink filter (and any confirmation preceded
  the day), `declared_sample_rate` is 1, no gap between drains exceeds
  `max_pull_gap_minutes` and a drain landed at least `pull_settle_minutes`
  after the day closed; otherwise `partial` with the failing condition as the
  reason. Pulls run only while verified, so unbroken drains also prove the day
  stayed verified.
- `declared_complete`: a completed upload declares a complete day within its
  client-reported scan. This claim is labelled as such.
- `partial`: sampled/filtered collection, delivery gaps, partial scans or
  best-effort Worker delivery. Worker-template coverage never exceeds partial:
  the template buffers matched events per isolate and sends a batch once the
  oldest has waited `worker_flush_seconds` or `worker_batch_lines` are pending,
  and an evicted isolate loses its buffer.
- `unknown`: no usable evidence for that day. Probes and unsupported batches
  cannot establish coverage.

A window's coverage is judged over closed reporting days: the day in progress
counts requests but cannot make a window incomplete. Only complete or
declared-complete coverage supports measured zero. Missing
requests under incomplete coverage are unavailable, accompanied by the absence
statement. Positive observed counts remain useful under partial coverage;
zero page counts/error shares remain unavailable there. Pages count exact,
joinable path identities. Requests are not sessions or citations.

Verification is `verified`, `unverifiable` or `failed_verification`. Reasons
distinguish no published ranges, missing/invalid IP, missing/stale snapshot and IP
outside published ranges. Only a contemporaneous snapshot can fail a request; an
IP outside a later snapshot's ranges is `unverifiable`
(`later_snapshot_mismatch`), because published ranges change. Verified rows retain the snapshot ID and
`contemporaneous` or `later_snapshot` basis. Historical imports verified using
a later snapshot disclose that limitation. Default metrics include verified and
unverifiable observations; failed verification is separately counted.
Crawler reason breakdowns and status-code counts are persisted in daily rollups
and remain available after raw expiry. Folder breakdowns are bounded to the top configured
page-size count; Activity exports contain retained observations only.

Reporting days use the captured GA4 property timezone, with UTC before capture.
Every read resolves the project's reporting timezone first: preset windows end
on the current reporting day there, and Activity bounds raw requests by local
midnights.
Every rollup records its timezone and formula version. Refresh recomputes from
current committed requests under the project lock, loading only the receipts
received on, or carrying lines from, the refreshed days. Dates older than
`retention_days - rollup_freeze_margin_days` are frozen; raw retention deletes
only observations, preserving receipts and projections. Rollups keep bounded
source batch IDs and the canonical queryless URL for joinable identities.
Retention and abandoned-upload cleanup continue when ingestion is disabled;
IP-range provider refresh is gated by ingestion enablement.

## Read APIs, MCP and configuration

The `ai-traffic` route family serves the screen's reads and CSV exports. Shared
[`ai-traffic.ts` contracts](../frontend/packages/contracts/src/ai-traffic.ts)
own the wire shapes. All reads render persisted data without crawling,
refreshing or calling providers. Cursors bind workspace, project, view, filters
and page size; exports use the same filters, sanitization and ordering. An
export counts its rows first and refuses past `max_export_rows` before reading
any, then streams keyset batches of `export_batch_rows` to the response, so the
API holds one batch at a time. Pages reads aggregate source-ID provenance only
for the persisted insight derivation.
The cross-signal composition (overview, Pages, URL detail, insights and the
citation-run selector) lives in `src/ai-traffic/`; it reads crawl-log windows
from `src/crawl-logs/` and owns the `ai_traffic_insights_refresh` kind.

`read_ai_traffic_pages`, `read_ai_traffic_url` and `read_ai_traffic_insights` share
these reads. The URL tool canonicalizes with the existing page owner and rejects
off-origin input. Reads never enqueue or rebuild insights. The Pages and URL tools
answer `unavailable` with reason `not_connected` when the window has no active
crawl-log source nor retained crawl measurement, no GA4 mapping and no completed
Visibility run, rather than empty rows.

The referrals read reports the persisted snapshot's window; with no snapshot both
`window_start` and `window_end` are null, and Overview offers Connect GA4 rather
than reporting GA4 as synced. Referrals opens on the last 30 days; "Latest synced
window" stays an option. A read with no range or window serves the snapshot with
the newest end date and, on a tie, the longest window: a sync writes its own
window and the preset family on one end date, so a shortest-first tie-break
served a one-day window. Source: owner decision of 15 November 2026, "Default to
last 30 days".

`ai_traffic_insights_refresh` writes one snapshot per preset window through the
existing analytics queue. Every pattern needs referral evidence, so only projects
with an active GA4 mapping derive insights; without one the read says to connect
Google Analytics. Each preset window ends on the last closed reporting day,
capped at the latest complete GA4 day, and replaces the older snapshot of the
same length. A preset read serves the newest snapshot of that length with its
dates; pattern-filtered Pages read over that snapshot's window. Terminal
crawl-log/referral refreshes, Visibility audit completion, Site Health
terminalization and source/mapping changes enqueue a refresh in their owning
transaction, and crawl-log maintenance enqueues one a day for each GA4-mapped
project not yet refreshed that UTC day. Every producer requests it through the queue's
`enqueueCoalesced` (`src/queue/enqueue.ts`, one advisory lock per kind and project), as the
rollup and Traffic snapshot refreshes do. Queued work is coalesced and debounced; leased/running
work gets a queued successor. Repeated queued triggers preserve the earliest
refresh deadline. The GA4 gate lives only in the executor: a project without an active GA4
mapping settles the refresh without deriving anything. Pattern-filtered Pages reads of a GA4-mapped project return a retryable
unavailable response while no snapshot exists, rather than an empty observed
population. Snapshots retain formula version, configured
thresholds and exact rollup, audit, artifact and crawl IDs. Four bounded patterns
cover verified crawls without identifiable referrals, referrals without recent
recognized AI crawls, exact-code verified errors on valuable pages, and key-event
concentration. Absence patterns require complete logs and unflagged complete GA4
partitions for the whole window; concentration additionally requires the full
input population. Partial coverage displays a notice. Copy describes co-occurrence
only, and Overview links to persisted pattern-filtered Pages and URL detail.

`read_crawl_logs` supplies summary, crawler, coverage and individual request
(`requests`) views; without an active crawl-log source or a retained measurement
in the window it answers `unavailable` with reason `not_connected`, while a
revoked source's history stays readable. Business context accepts the
`crawl_logs` section. MCP and the in-app Agent call the same authorized readers.

[`crawl-logs.json`](../frontend/services/api/src/config/crawl-logs.json) owns
formats, mappings, quotas, privacy patterns, retention, dispatch/debounce and
safe-fetch bounds. [`ai-traffic.json`](../frontend/services/api/src/config/ai-traffic.json)
owns insight thresholds, bounds and debounce. The Crawl Logs loader rejects
backdating at or beyond
`retention_days - rollup_freeze_margin_days`. The analytics worker owns refresh,
IP-range snapshot refresh, retention and abandonment; PostgreSQL owns their
dispatch and leases. IP fetches begin only after durable dispatch, use the shared
safe fetcher, and publish success/failure through fenced task settlement.

Collection needs the workspace plan's `crawl_logs` grant (every paid plan;
not the public trial; see [billing entitlements](billing-entitlements.md)) and
the global kill switch `ingestion_enabled` (on). Source creation, uploads and
webhook admission refuse with 409 `crawl_logs_not_in_plan` or
`crawl_logs_disabled`; reads keep working and report `availability`
(`available`, `not_in_plan`, `disabled`), which the app turns into an upgrade
or paused notice instead of setup. The check takes no capacity lock: a grant
change racing one batch decides that batch only. Raw `bot_requests` are kept
for `retention_days` (90); projections, coverage and receipts stay as project
data under the privacy policy's retention terms. This does not deploy customer
infrastructure. The
[public setup guide](../frontend/apps/docs/src/content/ai-traffic.md) and
generated Worker template describe customer-operated collection and its limits.
