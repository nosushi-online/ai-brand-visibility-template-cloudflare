# heyBoss.HERE

**Votre présence locale. Partout où vos clients vous cherchent.**

heyBoss.HERE is a multi-tenant SaaS for managing Google Business Profile locations, customer reviews, local publishing workflows and business discoverability across AI assistants.

> Important: heyBoss.HERE is not an official ChatGPT Business Hub product. Its AI presence module manages canonical business facts, structured website data, crawlability checks and recorded AI prompt observations. It does not claim privileged access to ChatGPT listings, ranking signals or private APIs.

## Product scope
- Multi-organization and agency workspaces
- Google Business Profile connection and supported location management
- Review inbox, reply drafts and approval workflow
- Local posts and editorial calendar
- AI presence knowledge profile, NAP checks and JSON-LD generator
- Reports, CSV export and audit history
- Stripe subscriptions with backend-enforced entitlements
- Protected platform administration

## Development
Node.js 22+ is recommended.

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

Set secrets only in local ignored files or a managed secret store. Never commit credentials.

## Documentation
- [Product specification](docs/PRODUCT_SPEC.md)
- [Technical architecture](docs/ARCHITECTURE.md)

## Current status
This repository branch is the heyBoss.HERE development foundation. External Google and Stripe integrations remain disabled until their OAuth credentials, API access, webhook endpoint and price IDs are configured and tested. Hosting is intentionally undecided.

## Legal and provider constraints
Google Business Profile operations are available only for supported APIs, approved projects and granted scopes. AI visibility checks are observational and cannot guarantee inclusion or ranking in any AI assistant.
