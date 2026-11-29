# Credits for every AI and provider feature

**Status: queued, not authorized.** This is a plan for after billing is enabled.
Nothing here is built, and today's behaviour (prompt runs, AI credits at
$0.001, the funded budget) holds until a later owner go ships it. Decisions are
[B77 and B78](../billing-decisions.md#decided-not-built).

## Direction (owner, 2026-11-29)

- The unit is called just Credits, not AI credits. Credits cover every feature that calls a model or a paid third-party
  provider (answer engines, DataForSEO, Tavily, Keenable, the platform gateway).
  Projects, prompt slots, Site Health crawls and the other occupancy and flag
  features stay plan allowances.
- 1 credit = 1 US cent. The value is public; the 30% markup stays internal.
- Credits are whole numbers and the smallest charge is 1 credit per call.
- Only calls a customer can see and run are charged. Internal analysis calls
  (perception, fact verification, labelling, content angles, shelf) are not
  charged; the flat per-engine price of an answer covers them.
- Answers cost a flat per-engine number of credits from config, held at
  admission and spent on a recorded answer, as probes and `taskFunding` work
  today. The rates are held at launch and sized from internal cost (B53).
- Onboarding (research, prompt generation) is not charged, trial included.
- The JEV judges are excluded from charging.
- Provider add-ons and top-ups retire once everything is credits. Project and
  Site Health add-ons stay.
- Managed plans hold more credits than BYOK. Plan credit numbers are decided
  after billing launches (B55).
- Marketing and legal copy waits until billing is enabled.

## Today (verified 2026-11-29, by code)

- `config/ai-credits.json`: `credit_microusd: 1000`, `markup_percent: 130`,
  rounded up to whole credits per call, minimum hold 1, unknown usage settles at
  the smaller of the hold and 10 credits (`billing/ai-pricing.ts`).
- Two consumables: `prompt_runs_per_period` (one per answer; `audits/prompt-runs.ts`)
  and `ai_credits` (agent, prompt generation, project research, buyer prompts,
  Search Intelligence, probes: 100 per managed answer plus 5 labelling).
- Included or uncharged today (`config/ai-credits.json`): answer_perception,
  fact_verification, probe_labelling, commerce_shelf, content_angles,
  prompt_quality_judge, internal_link_judge, commerce_competitor_discovery
  (Tavily) and research_evidence (Keenable), bounded by the B68 daily ceiling.
- Managed answer cost is bounded by the funded monthly budget
  (`config/billing.json`, `audits/admission.ts`), not by credits.
- Plan credit sizes in `config/billing-authoring.ts` are placeholders (B55).

## Changes

1. **Unit.** `credit_microusd` becomes 10000; every credit number in config
   divides by 10 (unknown-usage fallback, probe rates, trial, top-up, plan
   grants). Sub-credit amounts round up to 1 per call. Probe labelling at
   0.5 credit becomes 1. Grants issued before the switch keep their old numbers
   and would read ten times too large at 1 cent; with no customers yet, an
   operator revokes and re-grants internal workspaces at the switch.
2. **Answers.** Per-engine flat credits replace `prompt_runs_per_period`.
   Managed answers spend the engine rate; BYOK answers spend nothing for the
   answer (the customer's key pays, invariant 16). A failed answer releases its
   hold (B8, B47). The funded monthly budget retires.
3. **Newly charged provider calls.** Tavily competitor discovery and Keenable
   research evidence, when a customer runs them, charge the request fee times the
   markup, minimum 1 credit. They are not charged inside onboarding.
4. **Not charged.** Internal analysis calls, the JEV judges and onboarding stay
   uncharged; the B68 breaker keeps bounding them.
5. **Retirements.** `prompt_runs_exhausted` and `funded_budget_exhausted`
   collapse into `ai_credits_exhausted`; the usage meter shows one credit meter;
   provider add-ons and top-ups go.

## Traps

- The entitlement resolver throws on a grant whose capability left the registry
  (`entitlements/resolve.ts`), and grants are immutable (invariant 16). Keep
  `prompt_runs_per_period` in the registry as a retired, non-issuable key.
- Ledger rows and `platform_calls` stay at the old 0.1 cent credit; any report
  summing credits across `pricing_revision` values is wrong.
- Flat answer rates drift when `costs.json` changes: add a check that each rate
  covers the engine's estimated marked-up cost (`audits/costs.ts` `previewCost`).
  DataForSEO AI Overview and AI Mode have null catalog prices and are priced from
  the provider-reported charge; the flat rate must cover it.
- A charged call cannot run inside a transaction (`metered` in
  `billing/metering.ts` throws), so move any newly charged caller out.
- Holds must never refuse work the balance can pay (B58); size the trial with
  the hold sizes. Locks: billing locks never before project or domain locks.

## Order

1. Docs and owner decisions (this PR).
2. New unit in config and catalog, with a test that an old grant still resolves.
3. Newly charged provider calls (replacement gate inventory first).
4. Retire prompt runs and the funded budget; replace the `internal_costs` view
   label (forward migration).
5. Customer surfaces and docs, then copy when the owner says billing is enabled.

## Open

- Plan, trial and top-up credit numbers and the managed uplift: decided after
  billing launches and testing (B55).
- Per-engine answer rates: size from production `execution_cost_projections`
  (an operator read, not done).
- Whether the B68 breaker stays once only internal calls remain uncharged
  (assumed yes).
- Site Health internal-link judging needs its own audit first (backlog).
