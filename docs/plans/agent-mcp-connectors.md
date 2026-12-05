# Agent connectors through official MCP servers

The Agent connects to outside tools the way Claude and ChatGPT do: through each
vendor's official hosted MCP server, signed in per person. One MCP client in the
Agent worker replaces the roadmap's per-vendor native connectors for chat work.
Data that feeds metrics (GA4, Search Console, Merchant Center, BigCommerce,
Shopify, Cloudflare) stays on native integrations.

**Start condition:** after every PR of the 2026-12-05 connectors MVP run
(feed signals, GA4 revenue, BigCommerce, Merchant Center) has merged (owner,
2026-12-05).

## Owner decisions (2026-12-05)

- Only official, vendor-hosted MCP servers on a list CiteLadder ships; no custom
  server URLs.
- v1 list: Notion, Linear, Atlassian (Jira and Confluence), Asana, Slack, Google
  Drive and Docs, WordPress.com, GitHub, and Webflow if its official server is
  as easy; the test is "easy and useful for a CiteLadder user".
- Each person connects their own account; the Agent acts with that person's
  permissions in their chats.
- An Owner or Admin turns a connector on for the workspace; members then
  connect their own accounts.
- Reads run without asking. Each write shows a card with the tool and its
  inputs; the person can tick "always allow" for that tool, for themselves.
- Connected connectors are on by default in a chat; the person can switch any
  off for that chat from the composer.
- Every plan, trial included; connector calls draw on the Agent's normal
  funding.
- v1 includes a few Agent skills that use connectors, not only free chat.
- Connectors run only inside a chat turn the person started; no workflows or
  alerts in v1 (alerts keep the Slack webhook).
- Managed in Settings → Connectors and from a connectors menu in the Agent
  composer.
- The roadmap's native Notion, Jira, Linear, Asana, Slack two-way, Drive,
  WordPress, Webflow and GitHub connectors are dropped; MCP covers them.

## Implementer decisions

- Our own MCP client (streamable HTTP) in the Agent worker, not the model
  provider's built-in MCP connector, because writes stop at a card and resume
  on the click.
- The connector list (id, name, server URL, OAuth kind, client registration) is
  config, not service code.
- Sign-in follows the MCP authorization spec: OAuth 2.1 with PKCE, Dynamic
  Client Registration where the server offers it, a CiteLadder app's
  client id and secret where it does not (Slack, GitHub, Google).
- Per-person tokens are encrypted like integration grants, keyed by workspace
  and member, refreshed under a claim, never returned to the browser or the
  model. Disconnect revokes at the vendor where it can.
- A tool is a read when the server marks it `readOnlyHint`; anything else is a
  write and goes through the card.
- Tool names are namespaced by connector (`notion__search`). Tool lists are
  fetched on connect and refreshed on a bounded cadence, cached, and only
  enabled connectors' tools enter a turn.
- Connector calls count toward the existing per-turn tool budget; results are
  size-bounded and live only in the run transcript, never as evidence or in a
  read.
- A write card is a new proposal kind with no dry run (a vendor tool cannot be
  rehearsed); its preview is the tool's title and its inputs as row values.
  "Always allow" is a per-member, per-connector-tool grant, revocable in
  Settings → Connectors.

## PRs

1. **Client and sign-in.** Connector config, workspace enablement (Owner/Admin),
   per-person OAuth with token storage and refresh, Settings → Connectors (enable,
   connect, disconnect, status), the MCP client and tool discovery, and Notion
   reads working in a chat. Migration.
2. **Writes and the composer.** The connector write card and "always allow",
   the composer connectors menu with per-chat toggles and Connect.
3. **The rest of the list.** Linear, Atlassian, WordPress.com, Webflow (DCR
   servers), then Slack, GitHub, Google Drive/Docs and Asana once their apps
   exist (owner actions below). One connector per entry in config plus any
   vendor quirk, each tested against recorded fixtures.
4. **Skills.** Agent skills that use connectors: an Action to a Jira, Linear or
   Asana ticket; a report to Slack or Notion; a content brief to a WordPress or
   Webflow draft. Each names the kind of tool, not a vendor's tool, so a new
   connector needs no skill change. A site fix to a GitHub pull request waits
   for GitHub's connector.

Docs change with PR 1: [Agent](../agents.md) gets the connectors section;
[invariant 13](../invariants.md) names connector tools as the Agent's second
outside reach and a card click or a standing "always allow" as the explicit
decision for a connector write; the 2026-11-22 connectors entry in
[decisions](../decisions.md) is rewritten to these decisions; CLAUDE.md's
guardrail line matches.

## Owner actions

- Create a Slack app (MCP server access; workspace admins may need to approve).
- Create a GitHub App or OAuth app for GitHub's hosted MCP server.
- Create an Asana MCP app in Asana's developer console: its V2 server
  (`https://mcp.asana.com/v2/mcp`) offers no Dynamic Client Registration and
  the V1 server that did shut down in 2026.
- A Google OAuth client for the Workspace MCP servers; Drive scopes may need
  Google's verification, which takes weeks: start it with PR 1.

## Done when

A member connects Notion, Linear and Slack in Settings, asks the Agent to read
from each, approves one write per connector through its card, ticks "always
allow" on one tool and sees the next call run without a card, switches a
connector off in a chat and its tools are gone from that turn.
