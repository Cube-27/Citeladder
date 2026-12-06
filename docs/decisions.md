# Owner decisions across features

Interpreted rules that still bind, each with its owner source and date. A
decision is deleted when a newer one replaces it or when code or an owner doc
fully encodes it. Feature-local rationale lives in the feature's owner doc,
correctness rules in [invariants](invariants.md), visual choices in
[design](design.md), billing in the [billing log](billing-decisions.md).
[Record owner decision](../.claude/skills/record-owner-decision/SKILL.md) says
how to add or change an entry.

## Platform and schema

- **Schema changes are forward migrations.** From `0002_<name>.sql` on, never a
  reset or an edited applied file; [invariant 17](invariants.md#17-schema-changes-are-forward-migrations)
  has the mechanics; production is never reset for a schema change. Owner,
  2026-11-04. While there are no customers the owner may authorize a baseline
  refold, deployed only after the owner's own reset of every database. Five
  refolded `0001_baseline.sql` in place: 0001–0049 (owner, 2026-11-17),
  `0002_ai_visibility_gaps` with its existing-data branches removed (owner,
  2026-11-19), the Agent-plan and perception changes of November 2026,
  `0002_agent_hero` and `0003_perception_categories`, because they change every
  feature (owner, 2026-11-22), the MCP write removal and baseline audit fixes
  (owner, 2026-11-23), and the research-evidence drop
  (`0002_drop_research_evidence`) with the Site Health advisory removal, which
  takes `finding_class` off `site_issues` and `site_issue_catalogs` (owner,
  2026-11-23). Forward migrations from `0002` apply again after each. A reset is owner-run, never agent-run.
- **Superseded integration metric rows are deleted.** Once a newer complete
  resync of the same partition day is selected, the older revision's
  `integration_metric_rows` are deleted in batches; the raw payload stays in
  `integration_import_artifacts`. This is the one exception to append-only
  evidence ([invariant 4](invariants.md#4-evidence-is-immutable-and-is-not-truth)).
  Owner, 2026-12-06.
- **An app route change deletes the old route.** The signed-in app keeps no
  redirect, alias, tab-key remap or URL rewrite for a renamed or removed path or
  tab: an unknown path gets the not-found page, an unknown tab the page's
  default. Owner, 2026-11-20.
- **Access is looked up once per request** and never cached across requests, so
  removing a member, revoking a grant or ending a trial bites on the next
  request. Workers keep their own bounded reuse. Owner, 2026-11-02.
- **Failed reads surface within seconds**: one quick retry, then the inline
  error with Retry (policy in `QUERY_*`, `frontend/lib/config/operational.ts`).
  Owner, 2026-11-15.
- **Browser errors go to the API's structured log** through one same-origin
  endpoint: no new table, no third-party error service
  ([contract](api-error-contract.md#6-browser-error-reports)). Owner, 2026-11-02.
- **The app shell may sit in the back-forward cache** (`no-cache` HTML, not
  `no-store`); sign-out sends `Clear-Site-Data: "cache"` only (clearing
  `"storage"` would reset theme and cookie consent, undecided); API responses and
  bearer links stay `no-store`; the manifest is not standalone. Owner, 2026-11-13.
- **Browser minimum: Chrome/Edge 123, Firefox 132, Safari/iOS 17.5, Samsung 27.**
  No UI may depend on native popover alone (iOS Safari 18.3). Owner, 2026-11-13;
  [frontend architecture](frontend-architecture.md) owns the matrix.
- **Source files are limited by tokens (6,000), not lines**; the 500-line module
  rule is gone. Owner, 2026-11-13; [Development](DEVELOPMENT.md#source-file-size).
- **The app has no bundle size gate**: no CSS or JS budget check. Owner,
  2026-11-28.
- **Source code has no comments.** Names, types, tests and owner docs carry
  the meaning; a check enforces it and allows only machine-read directives.
  Owner, 2026-11-21 (#1136).
- **More than three parameters, or two of one type, take one object argument.**
  Lint enforces the count on every new PR against a per-file baseline of source
  files (not tests) that only shrinks, with no mass refactor and no hot-path
  exception; callbacks whose signature a library dictates are exempt. Owner,
  2026-11-27.

## Accounts, access and sign-in

- **One billing account per workspace.** A user owns one workspace and joins
  others by invitation; each workspace has one Owner, Owner and Admin hold equal
  permissions, Member runs the product, Viewer reads. No project ACLs, seat
  billing or account-link entity. Owner-confirmed, shipped in #61 and #58;
  [Workspace access](workspace-access.md) owns the behaviour.
- **Terms are accepted on the sign-in and sign-up forms, never on a later
  screen.** Since 2026-11-03 it is a statement under the form ("By continuing
  you agree to the Terms of Service and acknowledge the Privacy Policy"), not a
  checkbox. A session that predates a new revision signs in again rather than
  seeing an in-app consent screen. Owner, 2026-11-02 and 2026-11-03; the
  separate screen came back after #348 and #367, so don't reintroduce it.
- **Sign-up abuse controls.** Public sign-up refuses reserved mail domains
  (RFC 2606/6761) and a maintained disposable-domain list kept as repository
  config; Turnstile guards sign-up and every "email me a link" request, verified
  by the API and failing closed outside development. Owner, 2026-11-02. Sign-in
  is challenged after 5 failures for the address or network, and abuse budgets
  key on the IPv6 /64 (/56 for registration): owner AR-3, 2026-11-12
  ([audit remediation](#audit-remediation-owner-2026-11-12)).
- **Auth screens keep their look.** Email field `autocomplete="username"`; no
  show-password toggle, no `enterkeyhint`, button label and Confirm password
  unchanged; form errors stay per-field `role="alert"` with no summary. Owner,
  2026-11-13.

## Billing and metering

- **Provider portability; billing is operational but hidden.** Each
  intent, subscription and receipt binds to its originating provider and
  environment; Razorpay is the implemented provider. Checkout serves only
  workspaces holding `billing_checkout`; only the free trial is public. Owner,
  2026-09-24 and 2026-10-11 (B0, B2); enablement waits for the owner's
  separate live sign-off ([provider readiness](billing-provider-readiness.md)).
- **Platform AI is metered in AI credits** (1 credit = $0.001 of usage after a
  30% markup, at the serving model's token price); customers see only credits:
  the app names what a run uses as AI credits, never as a cost or a dollar
  estimate (owner, 2026-11-24).
  The Agent has no customer-model (BYOK) route; BYOK stays for answer-engine and
  research providers. Owner, 2026-10-11 and 2026-10-12 (B4, B8, B12, B19,
  B31, B53); prices and plan sizes are configuration (B55).
- **JEV (TypeSafe) judgments are unmetered and unthrottled**: calls run in
  parallel against a bounded count and each job's deadline. TypeSafe is a
  published subprocessor and `JEV_API_KEY` is enabled in production without
  waiting out the DPA's 30-day notice (pre-launch, no DPA customers); later
  subprocessor changes follow the notice period. Owner, 2026-09-28.

## Agent, MCP and public API

- **One Agent runtime; the Action is the unit of work.** One in-app Agent reads
  through the same registered read tools as MCP, applies internal skills the user
  may pick but never sees, and keeps versioned deliverables in the chat. Skills
  are not exposed through MCP or as a download. Generating or approving a
  deliverable never declares implementation. Owner, 2026-09-25.
- **Native tool calling, no agent framework**, on both providers behind the
  platform gateway (Anthropic and OpenAI-compatible); default model Claude Haiku
  5.5 at medium effort; reads in one response run together; earlier turns replay
  append-only so the prompt cache and thinking carry. Owner A1–A3, 2026-10-12.
- **The Agent drives the app.** A person can do their project's data and
  analysis work from the chat without visiting the screens: the Agent may make
  every project-data and analysis change a button makes, deletes included, each
  as a previewed card that only the person's click executes. Billing, plan,
  members, API keys and settings stay button-only. A long job is launched, the
  turn ends and the person resumes on return; no sub-agents. Sign-in lands on
  Overview until the Agent is tested; landing on the Agent is the last step.
  Owner, 2026-11-18 and 2026-11-22 ([plan](plans/agent-hero.md)).
- **The Agent declines work outside the app's purview**, such as writing a
  script for the person to run, and keeps every in-app tool and change kind.
  Owner, 2026-11-23
  ([operating contract](../frontend/services/api/assets/agent-skills/operating_contract.md)).
- **Agent model picker: Claude only.** Haiku 5.5, Sonnet 5.5 and Opus 5.5 at
  low, medium or high effort, chosen per chat
  ([B75](billing-decisions.md#agent-charging)). The OpenAI-compatible route
  stays in code and is not offered. Owner, 2026-11-22.
- **Agent uploads, inline views and connectors.** An uploaded file is chat
  material the Agent can convert into a CiteLadder import format and save
  through a card. The Agent shows the app's existing charts and tables in the
  thread from persisted reads. Integrations are connected from the chat. Owner,
  2026-11-22.
- **Agent connectors are official vendor-hosted MCP servers** on a list
  CiteLadder ships (no custom URLs). An Owner or Admin turns one on for the
  workspace; each person signs in with their own account and the Agent acts
  with that person's permissions, only inside a turn they started. Reads run
  freely; each write shows a card unless the person ticked "always allow" for
  that tool. The roadmap's native chat connectors are dropped; data that feeds
  metrics stays on native integrations. Owner, 2026-12-05
  ([plan](plans/agent-mcp-connectors.md)).
- **Agent skills.** Existing skills get a quality pass and simple skills are
  added for features that have none. Skills that act and cross-feature
  playbooks come after, tested locally before merge; how the harness runs a
  playbook is undecided. Owner, 2026-11-22.
- **The Agent behaves like a normal Claude chat.** One draft state (no
  outline-first phase; an outline only on request), revision by exact edits,
  generous limits so long work finishes, a failed turn that saved nothing is not
  charged (B58). Anthropic message threads are rejected (expire, don't compact,
  not durable): transcripts stay append-only in PostgreSQL. Owner, 2026-11-04.
- **Web search and several documents per chat.** Provider-hosted search only,
  bounded per turn, results shown as untrusted web sources apart from CiteLadder
  records (no page fetch; none on the OpenAI-compatible route). A chat holds
  numbered documents; any methodology may write in any chat. Owner, 2026-11-04
  ([invariant 13](invariants.md#13-the-agent-is-bounded-orchestration)).
- **The Agent works proportionately, with simple skills.** A representative
  sample is enough unless the person asks for every page; web search runs only
  when asked or genuinely needed. A skill gives the goal, where the data is, a
  few judgement points and the deliverable's shape, with no numbered methods or
  repeated caveats; brittle skills hinder the model. Owner, 2026-11-04.
- **Agent chat UX.** [AI Elements](https://ui.shadcn.com/docs/ai-elements) are a
  pattern source ported into `components/ui/`, never a dependency. People never
  see tool names, record IDs, UUIDs, `citeladder://` references or budget
  numbers. The Agent may propose marking an Action implemented as a card; only
  the person's confirmation declares it. Owner, 2026-11-13.
- **Scoped API keys are explicit user decisions.** `api_access` is a paid-plan
  capability; Owner or Admin creates a key, its scopes intersect its creator's
  live role, removing the creator revokes it ([invariant 10](invariants.md#10-automation-stays-bounded)).
  A key is a read key or a read and write key (every write scope); expiry is a
  preset (1, 7, 30 or 90 days, default 30), a custom date from today on, or
  never; a key can be revoked or deleted. Public reads: answers only. Public
  writes: bulk prompt changes only (status, topic, delete over a selection). No
  brand-fact scope; verdict overrides stay in the app. v1 keeps its conventions
  (no RFC 9457, no offset paging). Owner, 2026-10-10 (D4.1–D4.3), 2026-11-18
  and 2026-11-22.
- **MCP is read-only.** It offers analysis tools only, fewer than 60, the fewer
  the better; tools may be renamed, merged or removed. No change tools are
  listed and the only scope is `citeladder:read`, so changes happen in the
  app; the write catalogue is deleted. If changes return, each is its own tool,
  since OpenAI's directory review flags umbrella tools. The in-app Agent keeps
  every change kind. Owner, 2026-10-10 (D4.2) and 2026-11-23 ([MCP](mcp.md#changes)).
- **MCP reads grow by views first.** MCP and the Agent share one read catalogue
  in the Agent's cached prefix, so new reads are views or parameters on existing
  tools before new tools. Tool descriptions, links, docs site and changelog are
  refreshed with each change. Owner, 2026-11-18 ([MCP](mcp.md#the-catalogue)).
- **The OpenAI plugin carries exactly five positive review cases** (three
  negative); a new workflow replaces a case, never adds a sixth. Owner,
  2026-11-23 (`plugins/citeladder/plugin.json`).

## Prompts and Visibility

- **Onboarding creates no prompts**; an empty prompt set is valid and Overview
  and Prompts ask the user to choose questions. Owner, 2026-09-26.
- **Onboarding research keeps no evidence**: no field citations, evidence
  manifest or stored evidence; the reviewed suggestions are the output. Owner,
  2026-11-23.
- **Generated prompts are reviewed before tracking.** Generate stages candidates
  in a separate table, only a user's accept creates an active prompt (never a
  `proposed` status on `Prompt`, which every measurement query would have to
  exclude). Owner, 2026-09-26.
- **A quality judgment gates generated prompts** (`jev-gate-1`, provisional
  thresholds): a strong fail never reaches review, an uncertain one is flagged;
  `JEV_MODE=shadow` makes it record-only. A rejected candidate with a judgment
  is kept without its text as a calibration outcome. A judgment never retires a
  tracked prompt. Owner, 2026-09-26 and 2026-09-27.
- **Prompt Builder.** Generated prompts over 16 words are dropped and reported;
  topics are buyer-facing categories, never product lines, models or the brand;
  users control topics, search queries, distribution and context end to end; the
  Agent keeps `prompt_discovery`, following the builder's steps. Owner,
  2026-11-01.
- **The Prompts table shows every cohort**, and each prompt's Change compares it
  with its own previous measurement. Owner, 2026-11-15; its Sources column and
  Brands and Sources filters read persisted mentions and citations, owner,
  2026-11-17.
- **One prompt library** across every prompt set, Commerce's included. Runs add
  evidence and never hide earlier prompts; manual adds, imports and generation
  go to the oldest non-Commerce set. Owner, 2026-11-15.
- **One comparable baseline per run**, chosen by the Visibility comparison rule
  and read by Overview and Visibility alike (`comparisonBasis` in
  `@citeladder/contracts/comparison-reason`). `comparable` and `matched_subset`
  show a change ("8 of 12 answers comparable"); every other status shows none and
  says why. Owner, 2026-11-02 and 2026-11-15.
- **The period chip may show only its icon.** At its default the period or
  measurement filter is an icon chip like the other frequent filters; the data
  window stays in sight as the filter row's end text ("Latest run · 18 Nov
  09:12"), not as the chip's value. Owner, 2026-11-18.
- **Engine logos in the app are in their brand colours**, not the text ink, in
  filters and everywhere else an engine is named. Owner, 2026-11-24.
- **Answer-engine providers.** Perplexity is named "Perplexity" everywhere in
  the app and collected through DataForSEO, not a direct API. cloro serves only
  its AI answer endpoints, listed below DataForSEO in Providers and the launch
  dialog, by the user's API key or the managed platform key; an engine a
  provider has discontinued (cloro's Perplexity and Copilot) gets no engine or
  logo. The launch dialog shows the providers as pill tabs, each with its key
  input always open: no scrollbar, sheet or animation. Owner, 2026-12-05.
- **DataForSEO audit surfaces use the priority queue.** Google AI Overview,
  Google AI Mode and the ChatGPT and Gemini scrapers submit `priority` 2 tasks:
  double the per-task price for answers in minutes instead of about ten.
  Keyword research and other non-audit DataForSEO calls keep their queue.
  Owner, 2026-11-24.

## Site Health and data

- **Crawler parity checks stay deterministic** on evidence the crawl already
  fetches; headless rendering and external-link checks stay out. Title and meta
  length, thin content and long paragraphs are scored Low checks (config
  thresholds). Applebot joins both crawler-access checks, Applebot-Extended the
  AI-crawler check, which is a scored Low check (blocking a training crawler is
  the site's choice). Owner, 2026-10-17, 2026-11-18 and 2026-11-23.
- **User-visible text says "issues", never "defects"** (`finding_class` keeps the
  value `defect`). "Pages buried too deeply" is unknown unless crawl coverage is
  complete. Owner, 2026-11-01.
- **A score is 100 only when every applicable check was evaluated and passed.**
  A check that never ran (unknown, or not applicable only because an expected
  thing is absent) never lifts a page or snapshot score. Owner, 2026-11-23.
- **Every check is scored; advisory is not a class.** Every page and site-root
  check counts toward Web fundamentals or AEO readiness with a High, Medium or
  Low severity; crawl-wide findings keep a severity outside page scores, and
  diagnostics stay readings. Score cards and page scores say "N of M checks run"
  instead of "Limited evidence". Owner, 2026-11-23.
- **Client-side rendering is an issue, not missing evidence.** A page whose
  content the server HTML lacks is judged on that HTML: its content checks fail
  and it scores accordingly. The wording names client-side rendering and what AI
  crawlers see, never "needs JavaScript rendering". A check that does not fit a
  page (no date to compare a sitemap lastmod with, a canonical naming the page
  itself) is not a reason to call the page partly measured. Owner, 2026-11-24.
- **Downloads carry no internal ids or versions.** CSV and Markdown exports show
  what the screen shows: names, URLs and figures. Owner, 2026-11-24.
- **Site Health always opens on Pages**, never switching tab on its own. Owner,
  2026-11-02.
- **Site Health follows the approved mockup: one place per thing.** An issue
  name anywhere opens that issue's page; a URL anywhere (Pages, an issue's
  affected pages, link lists) opens the URL drawer with a section rail; no other
  drawers. AEO readiness is its own page under Website, not a Site health tab.
  Issues is one table grouped by kind, with no summary strip, fix-first cards or
  type tabs. Owner, 2026-11-24.
- **Site Health score cards show the score only.** A gauge with breakdown rows
  beneath; no figure strip above the cards on a finished crawl, and no
  measurement caveats ("Not every check ran", unresolved-check notes) beside the
  gauge or its rows. Web fundamentals is broken down by the same categories the
  issues carry (indexability, metadata, content, performance, security).
  Owner, 2026-11-24.
- **Browser Site Health reads carry no provenance id lists**; the rows keep them
  ([invariant 5](invariants.md#5-derived-artifacts-record-provenance)). Owner,
  2026-11-02. The Overview also drops the per-page eligibility reasons no screen
  reads, and a published Issues summary keeps its monitored affected count until
  the next publication instead of recounting it per read. Owner, 2026-11-20.
- **Domain verification, authorized-crawl receipts and enterprise SSO/SCIM wait**
  for an enterprise customer; before a crawl of the project's own site the user
  may choose to ignore robots.txt, with no verification required. Owner,
  2026-11-11.
- **VM-size performance fixes take the easiest reversible change.** A
  performance problem caused by the VM's size gets the simplest change that can
  be undone once the VM grows, such as a config switch, never a resize unless
  the owner asks. Owner, 2026-12-05.
- **No automatic daily import until the owner turns it on.** Scheduled
  integration imports are off by config (`scheduled_sync_enabled`, default
  false); a consent still queues its catch-up sync. Owner, 2026-12-05.
- **Search Console imports final data only.** Trailing days not yet reported are
  their own state, never zero, and never null the rest of the window. Owner,
  2026-11-02.
- **An absent value is one muted dash, named by its kind** in its tooltip and
  accessible name; words stay only for states a reader can act on and for
  sentences. [Design](design.md) owns the rendering. Owner, 2026-11-18.

## Actions and content

- **One Actions feature; content gaps from content pages only.** One list, no
  per-surface screens; content-gap findings are ordinary Actions drawn only from
  competitor and editorial content pages (never product, category or home pages)
  and answers to tracked prompts. Every page in the URLs Gap filter is an Action.
  An Action opens as a page, never a drawer. Owner, 2026-11-10 and 2026-11-16
  ([Opportunities](opportunities.md)).
- **No unmentioned-product Action without a shopping prompt** (owner,
  2026-11-24): a catalog product is flagged as never mentioned only when the
  audited prompts include shopping prompts that could surface it; otherwise the
  rule abstains with a reason.
- **Actions group Issues (IA1).** Each Site Health issue rule is one Action per
  Issues group, filed by its Issues section; no per-page finding
  becomes an Action; the Issues page is unchanged. Owner, 2026-11-16.
- **Action statuses: New, In progress, Done, Declined.** Accept or Work with Agent
  moves to In progress, Mark implemented to Done (the declaration), and a chat
  output never changes status. Done is final for the user; measurement shows as
  a badge. Owner, 2026-11-16.
- **Content optimization** ([owner doc](content-optimization.md)), owner
  2026-11-10: storage stays in the one Opportunity/Action store (CO2); evidence is
  titles of competitor and editorial pages cited in answers (CO3); clustering is
  by topic, free, persisted with its version over the last 30 days (CO4, CO8);
  Analyze a page lists only the crawl's content pages (CO6); Site Health issues
  stay in Issues and rule suggestions appear only in the editor (CO11); no grades
  or scores (CO14); content kinds are `article`, `guide`, `how_to`, `listicle`,
  `comparison`, `alternative`, `case_study_review` (CO15); the editor lives inside
  the Agent window as Markdown in CodeMirror 6 with offsets equal to server
  offsets (E1, E2); reverting an applied suggestion needs its span unchanged (E4).
  Open suggestions are highlighted in the article, an accepted one changes the
  article there, and the download is the revised page (2026-11-24).
- **Commerce** ([owner doc](commerce-intelligence.md)), owner 2026-11-11: product
  metrics read all runs, re-derived from stored answers over 30 days and never
  rewriting raw answers (CM1); structured capture starts with the ChatGPT
  carousel (CM2); no ratings or attribute extraction (CM4); shopping prompts are
  a category matrix, about 15–20% branded (CM7). The Shopping overview shows
  the change against the previous comparable period (CM8, owner 2026-12-04);
  metric charts over time are not built.

## Public website and copy

- **The site presents CiteLadder as open source** (AGPL-3.0, repo
  `https://github.com/abhij1306/CiteLadder`) as a supporting pillar: the product
  keeps the name "CiteLadder" (never "CiteLadder Cloud"), the homepage gets no
  added open-source line, the GitHub mark sits in header and footer, and
  `/enterprise` does not pitch self-hosting. Owner, 2026-10-20.
- **Modules carry plain names and renamed public URLs keep a 301** from the old
  path, served by the marketing Worker before Astro (no chains; Content Briefs
  became Content Optimization). Only the website and docs sites keep
  redirects; the API keeps no aliases and the app follows the route rule under
  Platform. Owner, 2026-11-04 and 2026-11-10.
- **The desktop navbar island hydrates only from 1280px** (`client:media`); no
  popover rebuild. Owner, 2026-11-13.

## App design (AR, owner 2026-11-20 unless dated)

[Design](design.md) holds the values; these are the rules behind them.

- **AR-1 Look:** [BigDesign](https://bigcommerce.github.io/big-design)'s tokens and
  control looks across the whole signed-in app, login and onboarding included,
  with its primary blue as the default accent; Switzer stays the sans face, and
  screens, layout and behaviour do not change (2026-12-06, replacing HeroUI and
  the flat panel look). Text is neutral grey, never blue, except the sidebar:
  nav rows are dark slate and the current row's text and icon are primary blue
  on a light fill with the blue bar. Secondary buttons, inputs and filters are
  white with an edge on every surface; tertiary buttons have no fill until
  hover. Segmented controls keep a grey track with a white thumb; switches keep
  their earlier look; status marks stay tinted with their shape icon and tags
  keep their earlier face (2026-12-06).
  **AR-2 Text:** body and labels 14px, captions 12px, headings at their earlier
  sizes and no app text heavier than 500 (2026-12-06); the Agent chat's
  conversation is the one exception at 15px (2026-11-28); phone fields stay
  14px, accepting the iOS focus zoom (2026-11-27).
- **AR-3 Metrics** sit in one strip with hairline dividers, never cards, with no
  meters, rings or bars in a cell. A strip is always one row, never wrapped into
  two (2026-11-25). A table may hold bars, all of one meter-column kind
  (2026-11-27). Exception: the Search Console tiles stay 2×2 with their values
  at the tile foot (2026-11-27, C21 b). **AR-4 Tables:** the first column takes the
  spare width and the others hug their content; its text is 400 like every
  cell (2026-11-27, C19). On a phone a wide table
  scrolls sideways with no sticky column, and truncated or overlapping text is
  the defect to fix first (2026-11-23).
- **AR-5** The line language (solid observed, dashed draft, `—` absent, printed
  `0`) and the accent meaning "you, here" stay; the accent also marks focus.
  Exception: the heat table keeps its accent heat scale for every brand
  (2026-11-27). Bars and meters once drawn in ink are the accent, and progress
  and busy marks are accent dots app-wide (2026-11-29).
- **AR-7** The website and docs keep their look; the app's tokens are its own.
- **AR-8 Sidebar collapse:** the toggle sits at the end of the Integrations row
  when expanded and on its own row in the icon rail (2026-11-21).
- **AR-9 Widths:** Overview is full width (2026-12-04); 1040 column for
  Issues, Actions, Agent, Settings and Agent context; 720 for Billing, Pricing
  and Runs; 800 for detail pages (AR-22); a Settings section at most 720
  (2026-11-27). Settings
  and Agent context list their sections in a sticky left rail, never a tab row,
  so their header and rail never move; only Business map's content is wider.
  Side space beats space in the middle (2026-11-20 and 2026-11-21).
- **AR-10** Pages are placed in standard layouts, never arranged by hand.
  **AR-11** A PR that grows the line count needs a reason.
- **AR-12** Sign-in and account pages keep the split screen with the showcase
  and an unboxed form; setup keeps its own layout. **AR-13** Focus is a subtle
  accent edge and glow; text areas and the Agent composer use a 1px accent
  edge and a faint glow, never the thick frame (2026-11-28, D13); a field an overlay focuses on opening shows the ring
  when a key opened the overlay and only the caret when a press did (owner,
  2026-11-27).
- **AR-14 No helper text** under a heading or field unless it carries what the
  label cannot (a limit, a count, an error).
- **AR-15 Business facts** are edited in the Prompt builder and Agent context's
  Business map only, sharing one offerings grid; Context's Company tab holds the
  target audience. The Prompt builder has its own Tracking row and keeps its
  steps in a left rail.
- **AR-16** Distribution shares and the intent mix are split bars in 5% steps
  totalling 100. **AR-17** A page whose content fits shows no scrollbar
  (2026-11-21).
- **AR-18 Icons** are Tabler's. A glyph beside text is centred on it and draws
  no taller than the text, so 14px beside the 14px body (2026-11-21).
- **AR-19 Perception › Brand** follows Peec's Brand view: figures, ranked
  attributes beside a sentiment donut, then an attributes table whose rows open
  to quotes. No sentence on it except quotes from answers; labels are one to
  three words and help sits behind an info icon. Its table may hold a
  negative-vs-positive bar, and its donut and bars may fill with status colours
  (2026-11-22).
- **AR-20 Sources** follows Peec's Domains and URLs views: no domain page, a
  domain opens the URLs tab narrowed to it, and an open URL joins the page
  breadcrumb, never a second breadcrumb or tab row (2026-11-22).
- **AR-21 Model names** appear only in Agent chat; every other screen names the
  answer engine alone (2026-11-22).
- **AR-22 Everything sits on a surface:** content is on a card, table or strip;
  only headings sit on the paper. The Site Health page detail and the Action
  detail pages are narrower than AR-9's column (2026-11-24).
- **AR-23 Long URLs** are cut in the middle, keeping their start and end, on
  every screen (2026-11-25).
- **AR-24 One composition:** every page, drawer and dialog is built from one
  closed set of section primitives so a layout bug shows everywhere at once;
  a section's header lives inside its card, as HeroUI's Card.Header
  (2026-11-26).
- **AR-25** The design-system composition check fails CI (design-system plan
  PR 2, owner-approved 2026-11-28).
- **AR-26 Design values are role tokens.** A violation is anything that would
  let a later design change drift one page: a raw value, or a page using a
  token or primitive class directly instead of a primitive. Text roles derive
  from one base per subdomain (app 14, website 16). A look a page needs adds a
  role token, never a raw value; a raw size, z-index, line-height or duration used once in its one stylesheet may stay inline, and a second use in that sheet is a `:root` variable (2026-11-27). The raw-value lint fails CI from a baseline
  that only shrinks (2026-11-26). Screens and pages hold no raw size or colour; a
  shared component holds no raw colour, and a raw size only when that component
  alone uses it. A value several components or pages share is a role, and a
  component that can be built from a primitive composes it (2026-11-27).
- **AR-27 Alignment** (2026-11-27): a card head's padding above and below its
  controls is equal, and a logo or mark never sets the row's height; an icon,
  mark or trailing meta beside a multi-line block centres on its first line; a
  table head holds title, search and actions on one row and wraps only when
  they do not fit. A control sits with the scope it changes: page-wide in the
  page toolbar, one card's in that card's head; filters stay their own chips
  while they fit and fold only the overflow (C5); export is `secondary` with
  its scope; an action shows once (2026-11-27). A card subtitle sits on the
  title row as muted trailing text when it fits and is otherwise not shown; one
  that only explains the card is deleted (2026-11-27).
- **AR-28 One term, "prompts"** (technically buyer queries), not "answers",
  for what a product or brand is measured in (2026-11-27). Product detail and
  the Products list follow it; other screens still say "answers".
- **AR-29 Card rows** (2026-11-27, C3): cards beside each other pair by content
  height, a tall card takes the row, and they align to their tops rather than
  stretching to a neighbour.
- **AR-30 Phone header** (2026-11-27, C18): below 900 the header shows the page
  title and the h1 stays for screen readers only.
- **AR-31 Control height 36** (2026-11-27; BigDesign medium 36, 2026-12-06): every control is 36 high with 12
  side padding, page tabs included; an icon inside another control (close ×,
  chip or tag remove, field end, date trigger, info hint) is 24
  (2026-11-29); large 40 only on flow pages; 44 on phones and coarse pointers
  stays. Button side padding follows the text, the same
  everywhere (2026-11-28, B8).
- **AR-32 One page spacing** (2026-11-27): page side padding, the gaps between
  sections and cards and the card inset are one 16 role on every page except
  the narrow ones.
- **AR-33 Claude Console dark** (2026-11-27): the app's dark theme is the
  Claude Console's neutral grey (design.md "Tokens" holds the values); our
  orange, accent and status hues stay, and a reference grey that fails AA is
  lightened by the smallest step that passes. The website's dark is unchanged.
- **AR-34 Cards and strips** (2026-11-28, D1, D2): a card with a head is a
  tray and a headless card is plain; a strip follows the same rule, and no
  title is invented to make one a tray. Run detail has no figure strip: one
  line under the title holds the status pill, the requested, completed and
  failed counts and the start time, plus the progress bar while running; no
  market tag (D3).
- **AR-35 One status look** (2026-11-28, D4): the tinted pill; `StateDot` and
  any second tone vocabulary fold into it.
- **AR-36 Remove and confirm** (2026-11-28, D5, D6): a row removes with a
  trash icon, a row with three or more actions uses a "…" menu, a chip or
  token uses ×, and a section-level act is a danger button; retiring a fact
  keeps the archive icon. Every destructive confirm is `ConfirmDialog`
  (warning icon, no close ×, solid red confirm naming the act, plain Cancel);
  a plan downgrade is a normal dialog with one primary.
- **AR-37 Save** stays in the card foot, sticky while the page scrolls; a card
  whose only content is one text input (Agent instructions) draws it with no
  padding around it (2026-11-28, D7 amending B6).
- **AR-38 Tables** (2026-11-28): every paged table shows range, total, arrows
  and Rows per page, the total omitted only where the API cannot count (D8);
  every table and grid head is 14px at 500 in `ink-2`, a sorted head `ink`
  (2026-12-06, BigDesign table head); a table is as tall as
  its rows, and fill space goes after a page's last card, never inside a table
  card (B9).
- **AR-39 Shared looks** (2026-11-28): dialog footers match drawers' (hairline
  above, 12 by 24) (D10); Prompt builder and onboarding share one step mark,
  done the primary tick and current the ink ring (D11); list rows are 44,
  Actions tree, Site health issue and action URL rows included (D12); a count
  is a muted number after the title, timestamps share one format and chart
  date ticks read "Sep 5" (D14); the sidebar is 240 wide (D15).
- **AR-40 Buttons by action** (2026-11-29): a button's look follows what it
  does. The one main action of a view is a solid accent fill; other weighted
  actions (Export, Add, Retry, a row's Apply) a solid neutral fill; repeated or
  low-emphasis actions (row actions, icon tools, overflow, Show more, Close,
  Clear, Cancel, Skip, Back) no fill until hover. A delete offered beside other
  options (row delete, Remove, Archive, Disconnect) is red text with a light red
  wash on hover; only the final confirm is solid red. Text that navigates is a link;
  tabs and segments keep their own look. Shared components build no raw action
  buttons.
- **AR-41 Text ladder** (2026-12-05): four text inks across the app, darkest
  first: `ink` at 500 for values, numbers, a row's main label and titles;
  `ink-soft` for plain body prose outside tables; `ink-2` for heads, labels,
  captions, units, metadata and descriptive table cells. In a table a row's
  name and its values are `ink` and every descriptive column is exactly the
  head's `ink-2`; `ink-soft` colours no cell; `faint` for the absence dash and `·`. A
  cell's second line is the 12px caption everywhere. No screen picks an ink or
  weight; components carry the role ([design](design.md#type)).

## Audit remediation (owner 2026-11-12)

IDs from the 2026-11-12 codebase audit; "AR" here predates the app design's.

- **AR-1** An unset or unknown `APP_ENV` refuses startup. **AR-2** Dev-only seed
  and reset tooling lives outside the tracked repository.
- **AR-3** Abuse budgets key on the IPv6 /64 (/56 for registration) with a
  global login-failure ceiling; Turnstile on login after 5 failures; a separate
  anonymous MCP registration pool.
- **AR-4** Agent reply links to unknown hosts confirm with the full URL first.
- **AR-5** Owned and competitor domains are platform-aware: shared-platform
  hosts are kept whole. **AR-6** Brand matching joins words only through
  configured aliases; names under 3 characters are not assessable on cited
  pages.
- **AR-7** Controls a role lacks are hidden, not disabled. **AR-8** Browser
  floor: Chrome/Edge 120, Safari/iOS 17.4, Samsung 25, with an update notice.
- **AR-9** Non-UTF-8 imports are refused with guidance; every import offers a
  sample CSV. **AR-10** `GET /health` answers a constant body without the
  origin token; every other path, `/ready` included, requires it.
- **AR-11** The API complexity and duplication ratchets skip only
  `services/api/src/generated/` (2026-11-13).

## Site Health crawling (SH-B owner 2026-11-12, CO owner 2026-11-17)

[Site Health](site-health.md) owns the contracts.

- **SH-B1** Every surface reads one current crawl: the newest usable crawl that
  is not a one-page rerun; a rerun updates only its page. The Pages table is
  made of the project's pages: each row shows that page's latest completed
  audit from any run, so a cancelled or failed run updates only the pages it
  audited and never blanks the table; re-audits and one-page runs are their own
  history rows, and a history row opens Pages or that page (owner, 2026-11-24).
  **SH-B9** Screens read
  each tracked page's latest audit; re-audits update the totals; the change
  graph is open issues over time, and a crawl list shows each crawl's own scores
  (owner, 2026-11-23).
- **SH-B2** Issues are tracked per page: an issue stays open until it is
  resolved on all its tracked pages, and a fix verifies only when every rule
  its finding folds together passes.
- **SH-B4** Nothing that changes analyzed pages or re-audits runs inside a
  running crawl; it is refused until the crawl ends.
- **SH-B5 Discovery:** the sitemap, deduplicated and free, with no product
  limit; every discovered URL is saved; index entries are followed on the
  site's own domain to a safety ceiling (about 1,000 files or 500,000 URLs); a
  file over 50 MB stays unread. Every full crawl re-reads it. The HTML walk runs
  only when there is no sitemap (with a "No sitemap" issue); an unreadable
  sitemap is retried, then the crawl analyzes what it knows as partial
  (2026-11-14 and 2026-11-17).
- **SH-B6 Tracked pages** are picked in a stable order, never by the person and
  never re-picked; the allowance mixes the important page types (product,
  article, FAQ, store and the like) rather than letting one type take it all
  (owner, 2026-11-24); full crawls fill the set up to the plan
  limit, with a global tracked-page cap of 500 pages (owner, 2026-11-24); an upgrade extends it, a downgrade keeps the first N. Page
  types are one normalised set, the analyzer's page kinds, each listing the
  sitemap and URL names that mean it, so tracking, classification and checks
  agree. A page's type comes from the child sitemap that lists it first and the
  system's own reading second; post means article, page decides nothing, brand
  and colour mean category, and a custom multi-word name decides nothing unless
  its words agree (owner, 2026-11-24).
- **SH-B7** One crawl action audits the same pages each time. **SH-B8** A
  tracked page answering 404 or a redirect stays tracked, reads "page
  unavailable" and opens that issue. **SH-B10** No crawl cooldown; instead
  each workspace has two temporary monthly budgets: 10 full crawls and 50
  single-page crawls in total, whoever starts them (person, Agent card or
  schedule); a crawl cancelled before it fetched a page gives its start back,
  and a scheduled crawl that finds one running retries after it ends (owner,
  2026-11-24; reviewed after the billing launch).
- **SH-B12** Mark fixed ("N of M pages fixed") and Re-run all exist; each issue
  shows pages New and Fixed since the previous crawl (owner, 2026-11-23); no
  per-issue score gain. **SH-B13** The tracked set
  has no editing API and the crawl request no advanced scope options; a page
  outside it cannot be crawled on its own, so asked to crawl one page the Agent
  offers the single-page card, which refuses an untracked page, and never a
  full crawl instead (owner, 2026-11-24).
- **Stall and live score** (2026-11-17): a crawl fails as overdue only after 30
  minutes with no task settled, capped at 12 hours; while it runs the score card
  is built from stored page scores.
- **Headline scores describe the site, not the sample** (owner, 2026-11-24): Web
  Fundamentals and AEO readiness weight each page kind's average by that kind's
  share of the site's known URLs, with the per-kind averages shown beside them;
  a plain average only when the inventory has no kinds.
- **CO-1** Only the runner's Site Health transactions turn
  `synchronous_commit` off (`SET LOCAL`); billing, ledger, webhook and paid
  provider commits stay durable. **CO-2** Terminalization is batched and leased;
  3 failed attempts end the crawl `failed` with a reason; a cancelled crawl
  stays `cancelled`.
- **CO-3** Live counters come from the crawl row, up to about 30 s old.
  **CO-5** A workspace-only index is dropped only if another index leads with
  `workspace_id`, else replaced by a composite that does.
- **CO-6** Evaluations carry their `analysis_id`; snapshots store no evaluation
  id list; evidence tables are partitioned by crawl month.
- **CO-7** Crawls of tens of thousands of pages complete on today's
  infrastructure: analysis, the score and Issues publish in batches while the
  crawl runs, a cancel keeps what was published, and every crawl-wide step
  works in bounded batches (2026-11-20).

## AI visibility (AV, owner 2026-11-17 to 2026-11-20)

- **AV-3** Only views of persisted fact-check data return. **AV-4** No strongest
  or weakest engine. **AV-5** Answers group by the topic frozen at the run;
  topic renames show.
- **AV-6** Competitors get theme counts; quotes stay brand-only. **AV-7**
  Position and win rate count only the tracked roster; every Position label's
  hint says it ranks among the brands you track (owner, 2026-11-24).
- **AV-8** Query fanouts count queries exactly as engines returned them, with
  Share, Change against the previous comparable run and Brands matched.
- **AV-11** Competitor discovery extends the perception template, adding no
  call. **AV-12** Verdict overrides count in accuracy with an "N edited" note;
  brand facts are typed by people, never drafted by models.
- **AV-13** Cross-run answers are a section on the prompt page. **AV-14** Brand
  has Insights and Perception; Perception has Brand, Market, Objections and
  Fact-checking tabs. **AV-15** A screen shows only data CiteLadder stores.
- **AV-16 Navigation:** Home (Overview, Actions), Brand (Insights, Perception,
  Competitors), AI visibility (Prompts, Prompt builder, Sources, Runs), Website
  (Site health, Issues, AI traffic, Page explorer), SEO (Performance, Keyword
  research), Commerce (Shopping, Products), Integrations in the foot (owner,
  2026-11-29). Page explorer is one filterable table joining Search Console,
  GA4 organic and AI referral sessions, citations, crawls and Site Health
  issues per URL (owner, 2026-11-29). Opening any page, from Page explorer or
  AI traffic, opens the one Site health page drawer; a page Site health never
  saw gets the same drawer with only its AI traffic section. The table has a
  CTR column and no Coverage column (owner, 2026-11-29). **AV-22** The search
  page is named Keyword research. **AV-23** The palette lists Fact-checking,
  Query fanouts and Prompt builder.
- **AV-24** Brand detection is fixed before any probe, and branded answers show
  on Perception. **AV-25** Brand facts has editable Aliases; matching
  normalises case, "&"/"and", spaces and punctuation on whole words.
  **AV-26** For prompts naming the brand, it counts as mentioned and perception
  reads the whole answer.
- **AV-27** Onboarding saves 5 to 8 buyer-facing themes (never company facts),
  hidden during onboarding; users edit them freely; probe answers map onto
  them. **AV-39** Perception › Brand labels each point with an open,
  buyer-worded attribute under editable categories rather than only fixed
  themes plus `Other`; this matters more than the Brand page's layout (owner,
  2026-11-22).
- **AV-28** The first probe groups objections by meaning; later probes map onto
  them and add only genuinely new groups; users rename, merge or delete.
- **AV-29 to AV-35 Probes:** one run asks market and objection questions on
  each search-capable engine with a saved key (managed mode uses CiteLadder's),
  on the engines the user ticks and as many times (1 to 3, default 3) as the
  user picks before running (owner, 2026-11-24); a Web search tick in the run
  window, off by default, words every question of that run as an instruction
  to use web search, on every engine (owner, 2026-11-24); direct questions ask
  about the
  project's brand only, theme
  questions cover competitors; on demand with an optional schedule; charged in
  AI credits shown first; tables lead with the position score (100 when named
  first, minus 10 per later place, 0 when not raised).
- **AV-36** No objection detail page and no "Draft rebuttal". The Objections
  table title is itself the link to the question's answers, filtered by engine
  and repetition; an objection lists each distinct wording once per engine; its
  sources are the pages cited by the answers that raised it, counted per
  answer (owner, 2026-11-24). **AV-37** An
  objection's Ask agent opens Agent chat, which lists its sources and suggests
  edits, outreach or advice, never acting on its own.
- **AV-40** A run's answered prompts reach the dashboards even when the run is
  cancelled or an engine fails. An engine whose key is out of credit stops with
  that error rather than retrying (owner, 2026-11-22). A running probe can be
  cancelled from its progress bar (owner, 2026-11-24).
- **AV-41 Customer voice:** on-demand research into what customers say about
  the brand, available to every user, with scheduled runs, run history and
  on-demand runs. It reads reviews, forums and blogs and keeps Reddit as small
  as possible. It supports Objections: a separate Brand › Customer voice page
  shares the objection groups, Perception › Objections gains a customers
  column, and its themes show the Perception position score as "AI raises it".
  No personas; competitors are backlogged; the UI and backend ship as separate
  pull requests (owner, 2026-11-29). A run reads only pages from the period
  chosen before it starts: 12 months by default, also 1, 3 or 6 months, at most
  2 years. Review sites, forums and blogs are a per-project list the user edits
  in the run drawer, seeded with the market defaults; a mistyped or unreachable
  site is refused, not saved. Praise themes have no Ask agent action. The
  Sources table pages at 10 rows and expands each site into its pages (owner,
  2026-11-29). A Products tab after Sources shows review counts and ratings for
  the 20 products most visible on the AI shelf, per channel (the brand's own
  product page and each marketplace of the project's market). Each run collects
  them as part of the run, paid in AI credits. India's marketplaces are Amazon,
  Flipkart, FirstCry and Myntra; the top English-speaking markets get their own
  lists, picked by the project's country (owner, 2026-12-04).
