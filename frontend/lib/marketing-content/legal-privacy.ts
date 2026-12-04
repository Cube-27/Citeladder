import { PARENT_COMPANY, type LegalDocument } from './legal';
import { legalSections } from './legal-text';

export const PRIVACY_POLICY: LegalDocument = {
  path: '/privacy',
  metaTitle: 'Privacy Policy · CiteLadder',
  updated: '2026-12-04',
  title: 'Privacy Policy',
  description: 'What personal data CiteLadder processes, why, and the choices you have.',
  sections: legalSections(`
## who | Who we are
${PARENT_COMPANY.legalName} (“Cube27”, “we”, “us”) operates CiteLadder, a marketing analytics service that measures how AI assistants and search engines mention and cite a business, which sources they rely on, and which website issues affect that visibility. Our registered office is ${PARENT_COMPANY.address}. Contact us at ${PARENT_COMPANY.email}.
This Policy covers the CiteLadder website, hosted application, account administration, purchases, support and data processed through CiteLadder features. For our own account, billing, security and support purposes we decide why and how personal data is processed. For personal data processed on a customer’s instructions, we act on behalf of that customer.

## information | Information we process
- Account and workspace: name, work email, authentication identifiers, organisation, roles, invitations and settings, used for sign-in, administration and permissions.
- Billing and tax: billing name, address and country, tax identifiers, plan, transaction references, invoices and payment or refund status, used for payments, entitlements, accounting, tax and disputes.
- Project configuration: domains, brand and competitor information, prompts, markets, languages and selected providers, used to configure analysis and monitoring.
- Website evidence: URLs, publicly accessible page content, technical metadata, extracted facts, links, crawl results and provenance, used for Site Health, reports and comparison.
- AI and content: prompts, relevant project context, instructions, generated responses and drafts, citations and execution metadata, used for requested AI assistance and visibility measurement.
- Connected sources: selected properties, encrypted credentials, search and analytics data, imported payloads and sync history, used for authorised integrations and analysis.
- Server logs you send us: if you connect AI crawler logs, your CDN or server sends request records for your site. We use the client IP address only while processing a record, to verify that a crawler is genuine, and do not store it. We store the crawler identity, the time, the response status and the page path without its query string (URLs that look like secrets are redacted). Detailed request records are deleted after 90 days; daily summaries are kept as project data under this policy’s retention terms.
- Usage and security: IP address, timestamps, device and browser information, requests, errors and operational events, used for security, abuse prevention and reliability.
- Product usage: in the hosted application, after you accept our Terms, the pages you view (without query strings or fragments), sessions and form submissions, linked to your account ID and a device identifier, with browser information. Amplitude collects it for us to understand and improve how the product is used; it is deleted with your account data on request.
- Support: messages and any details you choose to provide, used to help you and handle complaints.
- Cookies and browser storage: described in our Cookie Policy at /cookies.

## payment-and-public-data | Payment details and public information
CiteLadder does not store complete payment-card numbers, card security codes or payment-authentication secrets. Razorpay, our payment processor, handles those details.
Public pages and search results may contain personal information. Public availability does not remove our responsibility to handle that information lawfully.

## purposes | Sources and purposes
We receive information from you and your workspace users, connected accounts, customer-authorised website requests, selected AI, research and data providers, our payment processor, and your use of the Service.
We use it to deliver requested features, preserve project evidence, manage accounts and billing, respond to support requests, protect the Service, keep it reliable and meet legal obligations. We use only the data reasonably needed for the relevant purpose. Where consent is required, we ask for it for the identified purpose, and optional consent is never a condition of unrelated essential features.

## evidence | Website and project evidence
A requested crawl processes page bodies to extract relevant information. Extracted content, findings, links and technical provenance can remain in the workspace for history and comparison. AI responses and connected-provider imports may be retained as evidence. Evidence can contain personal or confidential information.

## ai | AI providers and data use
An enabled AI feature may send your prompt and relevant project context to the provider used for that feature. The in-app Agent always uses our platform providers (Anthropic or OpenAI); AI answer-engine audit calls you configure with your own API keys (BYOK) run under your own provider account and settings.
Agent conversations are stored in your workspace so a chat can continue where it left off. This includes the model’s working notes used to continue a chat, which are not all shown to you.
When you generate prompt suggestions, we may send each suggestion with your project’s business facts to a quality-checking provider, which answers fixed questions about whether the suggestion fits your business and reads like a real buyer’s question. When you run an internal link analysis, we send the provider short descriptions of pairs of your crawled pages, which it uses to answer whether one page should link to the other. Its answers decide which suggestions we show you; they are not used to score your business. Our subprocessor list at /subprocessors names this provider and the data it receives.
We do not sell Customer Data or use it to train third-party foundation models, and we do not disclose one customer’s private project information to another customer. Provider retention and processing depend on the provider’s service, agreement and configuration; we do not promise that every provider deletes data immediately.

## connected-accounts | Connected Google and other accounts
We access only the permissions and properties you authorise for an integration. Depending on what you connect, this may include search queries, pages, impressions, clicks, analytics events and associated reporting data. We may retain imported data and derived reports to provide the requested features.
When you connect Google Search Console or Google Analytics, we ask Google for read-only access to that product and never change anything in your Google account. We list the properties you can access so you can choose the one for your website, then import daily aggregate reports for it: search clicks, impressions, click-through rate and average position by query, page, country and date; and sessions, engaged sessions, key events and, for online stores, transactions and revenue by channel, source, referrer and landing page. Google Analytics reports are aggregates and contain no individual visitor records. We use this data only to show search and AI traffic reports in your workspace and to answer your questions about it through the Agent, the AI assistant connections you authorise and the exports you request.
CiteLadder’s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements. We use Google user data only to provide or improve the user-facing features described here. We do not transfer it except to provide those features at your request (for example, to the AI provider that answers your question), for security purposes such as investigating abuse, to comply with applicable law, or as part of a merger, acquisition or sale of assets, and then only after obtaining your explicit prior consent. We do not sell it, use it for advertising, or use it to develop, improve or train generalised AI or machine-learning models. Our staff do not read it unless you permit it, it is needed for security, the law requires it, or it has been aggregated and anonymised for internal operations.
You may disconnect an integration in Settings or revoke permissions through the provider. Disconnecting revokes our access and stops future imports; it does not automatically erase imported history. You can request deletion of that history separately.

## google-recipients | Who receives Google user data
We do not sell Google user data, and we do not share, transfer or disclose it to third parties for purposes other than the ones described in this Policy. We share, transfer or disclose data received from Google APIs only with the recipients below, each only for the purpose stated, and with no one else, including advertisers, data brokers, information resellers or other customers.
- Google Cloud (United States), our hosting provider, which stores the imported data in CiteLadder’s database and runs our servers on our behalf.
- Cloudflare, our network provider, which delivers your workspace pages, including your search and traffic reports, to your browser.
- Anthropic or OpenAI (United States), our AI model providers, only when you ask the in-app Agent a question about your search or traffic data. We send them the relevant imported data with your question to produce the answer for you.
- AI assistants and API clients you connect, which receive only the data their requests return within the access you grant.
- Members of your workspace, according to the roles you or your administrators assign.
- You, in the exports you request.
- Authorities, where needed to comply with applicable law or for security purposes such as investigating abuse.
- A successor in a merger, acquisition or sale of assets, only after obtaining your explicit prior consent.

## recipients | Recipients of other data and external clients
This section covers data other than Google user data. Google user data goes only to the recipients listed under Who receives Google user data, never to the other providers named here.
We disclose other data as needed to infrastructure, AI, research, product analytics, monitoring and support providers that help us run the Service; to our payment processor; and to connected platforms under your instructions.
Workspace administrators and authorised members may access information according to their roles. If you authorise an API or MCP client, that client receives the data returned within its permissions and its provider may retain it independently. Once delivered, that data is handled under the client’s terms, not ours, and we are not responsible for it. Revoking access stops future requests.
We may also disclose information to advisers or authorities where necessary and lawful.

## assistants | AI assistant connections (MCP)
You can connect an AI assistant to CiteLadder through our MCP server, including as an assistant plugin. The assistant registers itself with a self-declared name and its return address, and you sign in to CiteLadder and approve which workspaces it may use and whether it may make changes.
- Data we collect: the assistant’s registration, your account and the workspaces you approved, the access you granted, when you connected and when the connection was last used. We process each request the assistant sends to answer it and do not keep it, except a change prepared for your confirmation. Access tokens are stored only as keyed hashes.
- Purpose: to authenticate the assistant, answer its requests from the saved records of the workspaces you approved, make a change only after you confirm its preview, limit request rates and keep the connection secure.
- Recipients: the assistant receives only the data its requests return within the access you granted; its provider handles that data under its own terms, as described above. We do not sell this data or use it to train models.
- Retention: an assistant registration never used to connect may be deleted after 24 hours. A prepared change expires after ten minutes if you do not confirm it. A connection lasts until it is revoked, and must be approved again at least every 180 days. Records of ended connections, used approvals and confirmed changes are kept for 180 days for security and audit, then deleted. Each change made through a connection is also recorded in the workspace’s security log.
- Your controls: remove a connection at any time in Settings → MCP connections or from your assistant; it stops working at its next request. Workspace Owners and Admins can remove connections to their workspace. Changes are offered only if you tick Allow changes, and each one is shown for you to confirm first.

## retention | Retention, export and deletion
We retain project data, including Agent conversations, while your workspace has access to the Service and until you delete it. Cancelling a subscription does not immediately delete your workspace or its history.
Once all paid access to a workspace ends, you have 30 days to request an export of supported Customer Data. We then delete or de-identify the workspace’s project data within a further 30 days. A free trial workspace that is not converted to a paid plan is deleted with its data 30 days after the trial ends.
You can ask us to export supported Customer Data or delete your data at any time by emailing ${PARENT_COMPANY.email}. We will verify your identity and authority, then complete a verified deletion request within 30 days. Any backup copies are removed within 90 days after deletion from our active systems.
When you reject a suggested prompt that was quality-checked, we keep the check’s result, without the suggestion’s text, for up to 180 days to improve those checks.
We may keep limited billing, tax, accounting, consent, security, fraud or dispute records for the period the law requires. Third-party providers and external clients you authorised may retain their own copies under their terms.

## security | Security and international processing
We protect personal data, including Google user data, with encryption in transit (TLS) and encryption at rest on Google Cloud. Workspace data is available only to members of that workspace according to their roles and to authorised Cube27 personnel. Access and refresh tokens for connected accounts, including Google accounts, are stored encrypted. We also apply rate limiting and log security events such as sign-ins and changes made through connected assistants. No online service provides absolute security.
We operate from India. The Service is hosted on Google Cloud in the United States (us-central1), with Cloudflare delivering the website and app from its global network. Our other providers may process information in other countries; our subprocessor list at /subprocessors gives each provider’s location.

## rights | Your choices and requests
Depending on applicable law, you may request access to, correction of, erasure of or a copy of your personal data; withdraw consent; object to or restrict certain processing; nominate a person where that right applies; or complain to the relevant authority.
Email ${PARENT_COMPANY.email}. We may ask for proportionate verification. Withdrawing consent does not invalidate earlier lawful processing but may stop a feature that needs the data. For data controlled by your organisation, direct the request to its workspace administrator; we will assist that organisation as the law requires.

## children | Children
CiteLadder accounts are for adults aged 18 or over. The Service is not directed to children. Contact us if you believe a child’s data has been collected inappropriately.

## updates | Updates and contact
We update this Policy when our practices change and give notice of material changes where required.
Questions or complaints: ${PARENT_COMPANY.email}, or ${PARENT_COMPANY.legalName}, ${PARENT_COMPANY.address}. Our contact page at /contact lists every channel. You keep the right to approach the relevant authority.
`),
};
