# Competitor feature gaps

**Status: queued, not authorized.** Implementation starts 2026-12-05, one PR at a time.
Source: the owner's competitor research of 2026-12-04 (Peec, Profound, Otterly,
Ahrefs, Semrush and open-source trackers), narrowed by the owner's answers the
same day. PRs run from least to most effort. Only the last one is still gated.

## Owner decisions (owner, 2026-12-04)

- Perplexity is collected through DataForSEO Live Perplexity LLM Responses, the
  existing vendor. cloro has since discontinued its Perplexity and Copilot
  scrapers; its other consumer-app engines ship as a BYOK provider.
- Grok is collected through the xAI Responses API with BYOK and platform
  credentials, like the existing API engines. DeepSeek is not built.
- Alerts go by email and by a Slack incoming-webhook URL per workspace, with
  thresholds the user can edit for each project.
- Rank tracking is a tracked keyword list pulled through the existing
  `google-organic-serp` call, never Labs `ranked_keywords` estimates. Its schedule
  is off by default, with daily, weekly or monthly options, like probe schedules.
- Commerce gets previous-period deltas, which lifts CM8.
- Bulk title/meta generation follows the approved placement in PR 8. The free
  single-URL audit is discussed with the owner before it is built.
- Not building: DeepSeek and the content coverage-score editor. In the backlog:
  white-label, share links, Looker Studio, the report builder and scheduled PDFs, MCP write
  access.

## PRs

### 1. Commerce previous-period deltas (S)

Show the change against the previous comparable period on the Commerce
overview, reusing the Insights comparable-run logic. Rewrite CM8 in
[decisions](../decisions.md) and the "no previous-period deltas" lines in
[Commerce](../commerce-intelligence.md) in the same PR.

### 2. Notes on trend charts (S)

A user adds a dated note to a project. Every trend chart shows it next to the
automatic markers (prompt set, model, Action). Notes are workspace-authorized
and record who wrote them.

### 3. Insights persona filter (S)

Prompts already store their persona (`services/api/src/prompts/`). Add a persona
filter to Insights, next to the existing filters. A prompt with no persona stays
`not_applicable` and is never counted as zero.

### 4. Perplexity engine (S–M)

- A new `perplexity` logical engine (`packages/contracts/src/providers.ts`)
  sends through the DataForSEO envelope client. It turns on the existing
  `perplexity` catalog entry (`config/providers.json`).
- It is labelled as an API answer, the same way as ChatGPT and Claude through
  the API. A later consumer engine gets its own key.
- Pass the market as a parameter, never in the prompt text, which can trigger
  "personal search" errors. Strip unresolved `[cite ]` markers.
- Citations, fan-out queries, perception, fact-checking and markets work
  through the existing pipeline. PerplexityBot and Perplexity-User are already
  in `config/crawlers.json`. Check that perplexity.ai is in the referral list.
- Check with `legal-decisions.md` whether sending prompts on to Perplexity
  through DataForSEO changes the subprocessor list.

### 5. Grok engine (S–M)

- A new `grok` logical engine on `https://api.x.ai/v1/responses`, using the
  OpenAI Responses request format, so the ChatGPT API transport mostly carries
  over. Model `grok-4.7`, model ID kept in config.
- Turn on both `web_search` and `x_search`, so answers stay close to what
  grok.com users see. Map each market onto `user_location` (country, city,
  region, time zone).
- Only the numbered links in the answer text count as citations.
  `response.citations` also lists sources Grok read and dropped, so it feeds
  "Read, not cited" instead. `web_search_call.action.sources` feeds Query
  fanouts. An answer with no numbered links has zero citations even when Grok
  searched.
- Labelled as an API answer, not the grok.com app.
- BYOK and platform credentials follow the existing engines. Add xAI to the
  subprocessor list and the legal pages.

### 6. Alerts (M)

- Triggers: a visibility or share-of-voice drop, a new competitor, a sentiment
  shift, a contradicted fact, a new objection, and ops failures (crawler
  errors, a stalled log source, a failed run, audit or crawl).
- Rules are evaluated from persisted projections when a run, probe, crawl or
  log sync finalizes. Never crawl, sync or call a model to evaluate them.
- Defaults live in config. The user can turn each rule on or off and change its
  threshold for each project, and picks the recipients and the Slack webhook.
- Delivery is a PostgreSQL-queued task per alert, with idempotent delivery
  records. Email uses the existing Resend sender. The Slack webhook URL is
  stored encrypted as a credential.

### 7. Rank tracking (M)

- A tracked keyword list per project. The customer adds keywords by hand or
  by CSV, including keywords the site doesn't rank for yet.
- Each keyword is pulled for one market (country and language) and device
  (desktop by default, mobile optional) through the existing
  `google-organic-serp` call.
- Each check stores our best position and URL, the positions of tracked
  competitors, whether an AI Overview was shown, whether the brand was cited in
  it, and the cited URL.
- A position history table, a trend chart for each keyword and an average
  across the list.
- When a keyword drops out of the top 10 or loses its AIO citation, an Action
  opens.
- A missing check reads "not run", never zero, under the same coverage rules as
  visibility.
- The schedule is off by default, with daily, weekly or monthly options, like
  probes.
- Readable through the public API and MCP.
- Pulls are charged the way runs are charged today (owner, 2026-12-04).

### 8. Bulk title/meta generation (M)

The owner approved the placement on 2026-12-04.

- On the affected-pages table of a title or meta issue, add a checkbox column
  first and a tinted "Suggested title" (or "Suggested meta description") column
  right after the current value.
- Each suggestion cell shows Generate, then "Generating…", then the suggestion
  with its character count, Copy and Regenerate.
- The toolbar gets "Generate all" next to Export CSV. Ticking rows shows a
  selection bar with "Generate for N" and "Export selected".
- The Action detail page renders the same table. The URL drawer shows the
  suggestion inline under each title or meta issue, one page at a time.
- Widen the issue detail and Action detail pages, which are narrow today, so the
  column fits. Only these two screens change; pages sharing their layout keep
  their width.
- A suggestion is saved once per page and rule, so it shows on all three screens.
  Reads never call the model. A suggestion is a draft that is copied, exported
  or handed to the Agent; it is never published. Bulk generation is one capped
  queued job, charged the way AI calls are charged today.

### 9. Free single-URL AI-readiness audit (discussion gate)

A public, no-login audit of one URL, possibly on the landing page. **Gate:**
discuss it with the owner before building.
