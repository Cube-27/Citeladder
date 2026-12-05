---
title: 'API changelog'
description: 'Additions and changes to the REST API within v1.'
group: 'API'
order: 356
updated: '2026-12-05'
---

Additions and changes within `v1`. Existing fields keep their meaning; new fields and operations are added without a new version.

## December 5, 2026: cloro engines

- `bing_ai_mode`, `meta_ai`, `chatgpt_full_cloro`, `chatgpt_search_cloro`, `google_ai_overview_cloro`, `google_ai_mode_cloro` and `gemini_cloro` are new engine values in [Launch an audit](/api/endpoints/audits/launch-an-audit/), [Estimate an audit](/api/endpoints/audits/estimate-an-audit/) and audit schedules, and appear in visibility results for runs that measured them. Their answers come from the consumer apps through cloro, on the workspace's own cloro key or, on managed plans, the platform key, and `cloro` is a new transport provider value.

## December 5, 2026: Grok engine

- `grok` is a new engine value in [Launch an audit](/api/endpoints/audits/launch-an-audit/), [Estimate an audit](/api/endpoints/audits/estimate-an-audit/) and audit schedules, and appears in visibility results for runs that measured it. Its answers come from xAI's API, and its estimate includes token and web-search cost like the other API engines.

## December 5, 2026: Perplexity engine

- `perplexity` is a new engine value in [Launch an audit](/api/endpoints/audits/launch-an-audit/), [Estimate an audit](/api/endpoints/audits/estimate-an-audit/) and audit schedules, and appears in visibility results for runs that measured it. Its answers come from Perplexity's API through DataForSEO, and its estimate includes token and request cost like the other API engines.

## December 5, 2026: Rank tracking

- New read operations under the project: `GET /projects/{project_id}/rank-tracking` returns tracked keywords with their latest and previous checks, a summary, the daily average-position trend and the schedule; `GET /projects/{project_id}/rank-tracking/keywords/{keyword_id}` returns one keyword's checks and trend. A check is `not_run`, `failed` or `observed`; an observed `position` of `null` means not in the results read.
- Audits and audit schedules can carry `audit_scope` `rank`, and schedule `cadence` adds `monthly`.

## November 29, 2026: Search and organic signals on AI traffic pages

- AI traffic pages and page detail add `search_clicks` and `organic_sessions` (each with `state`, `value`, `coverage` and `reason` like the other signals), `search_impressions` and `search_position`.
- The pages list and export take `signal` (`search_clicks`, `organic_sessions`, `referrals`, `citations`, `findings` or `crawl`) to keep pages with a nonzero value for it, and `sort` adds `clicks_desc`, `impressions_desc`, `organic_sessions_desc` and `findings_desc`.
- The pages CSV adds `search_state`, `search_clicks`, `search_impressions`, `search_position`, `organic_state` and `organic_sessions`.

## November 22, 2026: Google AI Mode, brand prompts and perception attributes

- `google_ai_mode` is a new engine value in [Launch an audit](/api/endpoints/audits/launch-an-audit/), [Estimate an audit](/api/endpoints/audits/estimate-an-audit/) and audit schedules, and appears in visibility results for runs that measured it.
- [Generate prompts](/api/endpoints/prompts/generate-prompts/) takes `mode`: `market` (the default, unchanged) or `brand`, which writes up to 10 questions about the business itself. A project holds at most 30 brand prompts, tracked and pending together; a request over that is refused with 422 before anything is spent. Brand prompts carry the new intent value `evaluation`.
- [Get answer perception](/api/endpoints/visibility/get-answer-perception/): each quote has an `attribute`, the point in a buyer's words (`labelled` with its `name`, `not_found`, or `not_labelled` for answers labelled before attributes existed), and each entity has `categories` with their mentions, positive and negative counts and most raised attributes.
- [List visibility markets](/api/endpoints/visibility/list-visibility-markets/): each market has `responses`, the answers its mention rate is counted over.

Answers from engines reached through a provider API are now collected without a length instruction and can be longer; runs collected before and after this change are not compared directly.

## November 18, 2026: Bulk prompt changes

New operations, under the `prompts:write` scope:

- [Activate or archive prompts](/api/endpoints/prompts/activate-or-archive-prompts/) (`POST /prompt-sets/{prompt_set_id}/prompts/bulk-status`): up to 500 prompts of one prompt set in one change.
- [File prompts under a topic](/api/endpoints/prompts/file-prompts-under-a-topic/) (`POST /prompts/bulk-topic`): up to 500 of the project's prompts; `topic_id: null` takes them out of every topic.
- [Delete prompts](/api/endpoints/prompts/delete-prompts/) (`POST /prompts/bulk-delete`): up to 500 of the project's prompts.

Each is all or nothing: an id that is not a prompt of the path's prompt set or project refuses the whole request with 404, and nothing changes. Send an `Idempotency-Key` with each.

## November 18, 2026: Field and parameter descriptions

The visibility, perception, query fan-out, prompt metric and competitor suggestion fields, and the shared selection parameters (`audit_id`, `audit_ids`, `market`, `topic`, `engine`, `cohort`, `selection_mode`, `baseline_*`, `standing`, `granularity` and others), now carry a `description` in [openapi.json](https://api.citeladder.com/v1/openapi.json) and on the endpoint pages. [Metrics and states](/api/metrics/) defines each metric. No field or behaviour changed.

## November 18, 2026: Answers, rate limit headers and new visibility fields

New operations, under the `read` scope:

- [List a prompt's answers](/api/endpoints/prompts/list-a-prompt-s-answers/) (`GET /prompts/{prompt_id}/answers`): every successful answer one prompt got across runs, newest first, paged with a cursor.
- [List answers](/api/endpoints/visibility/list-answers/) (`GET /visibility/answers`): the answers of a selection of runs, with the searches they ran, the brands they mentioned and the pages they cited.

Every authenticated response now carries `RateLimit-Policy` and `RateLimit` headers (see [Rate limits](/api/rate-limits/)).

Added to existing operations:

- A `topic` filter on visibility, trends, cited sources, markets, ads and query fan-out. It reads the topics each run froze when it ran.
- Win rate (`win_count`, `win_answers`, `win_rate`), average position and net sentiment for each brand in visibility rankings and prompt metrics.
- Share of voice, sentiment, web search use, sources and named brands on each row of prompt metrics.
- `events` on each trend point: prompt panel changes, engine model changes and Actions going live.
- `share`, `change` and `brands` on each query fan-out row, and the `order` (top, rising or falling) and `search` parameters.
- Perception breakdowns by engine, topic, prompt and over time, and competitor themes.
- [Reject a competitor suggestion](/api/endpoints/competitors/reject-a-competitor-suggestion/), and suggestions found by a name answers used (`kind: named_in_answers`) as well as by a cited domain.

See [Metrics and states](/api/metrics/) for when the new fields are `null` or `0`.

## November 18, 2026: Endpoint pages and a description for every operation

Every operation now has a title, a description and a request and response example, in [openapi.json](https://api.citeladder.com/v1/openapi.json) and on its own page under [Endpoints](/api/endpoints/). Each shared schema has a page too. No operation, field or behaviour changed.
