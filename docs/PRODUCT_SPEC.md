# heyBoss.HERE — Product specification

## Vision
heyBoss.HERE is a French-first multi-tenant SaaS for businesses and agencies to manage their Google Business Profile presence and improve the accuracy and discoverability of their business information across AI assistants, including ChatGPT. It is not an official ChatGPT Business Hub console and must never claim access to private ChatGPT ranking or listing APIs.

## Personas
- Independent business owner: one to five locations, profile quality, reviews and updates.
- Multi-location brand: central governance, location-level permissions, bulk operations and reporting.
- Agency: multiple client workspaces, team collaboration, approval workflows and consolidated billing.
- Platform administrator: tenant support, plan management, integration health and audit trail.

## Core product areas
1. Marketing site: value proposition, product tours, pricing, FAQ, legal pages and signup.
2. Identity and tenancy: email authentication, verified email, password reset, organizations, invitations and role-based permissions.
3. Business portfolio: organizations, clients, locations, business profile fields, categories, service areas, opening hours, holiday hours, media, services and products.
4. Google Business Profile: OAuth 2.0 authorization, account/location discovery, profile updates, reviews, review replies, local posts and supported performance metrics. Every operation must be checked against current Google API capabilities and granted scopes. Store refresh tokens only server-side and encrypt at rest.
5. Reputation inbox: unified reviews, filters, response suggestions, human approval, reply history and audit logs. Never auto-publish generated replies without explicit organization policy and user authorization.
6. AI presence workspace: canonical business knowledge profile, NAP consistency checks, website URL and crawlability checks, LocalBusiness/Organization JSON-LD generator, FAQ and service content, sitemap/robots/llms.txt guidance, and recorded prompt tests across available AI models. Results are observations, not rankings or guarantees.
7. Reports: profile completeness, review response rate, rating trends, activity and AI-readiness checklist; CSV export initially, PDF later.
8. Billing: Stripe Checkout, customer portal, webhook-driven subscription state and backend entitlement enforcement.
9. Platform administration: organizations, users, subscription state, integration status, sync jobs, audit log and feature flags.

## Initial pricing (EUR, configurable in Stripe)
- Starter: €19/month, 1 location, 1 seat.
- Pro: €49/month, 5 locations, 3 seats, review workflow and reports.
- Agency: €99/month, 25 locations, 10 seats, client workspaces.
- Enterprise: custom quote.
Annual billing can be enabled after monthly billing is verified. Display VAT/tax treatment clearly and let Stripe Tax/configuration determine applicable tax.

## Roles
- platform_super_admin: explicit server-side allowlist/provisioning only.
- organization_owner: billing, members, all organization resources.
- organization_admin: manage locations, integrations and members (except ownership/billing transfer).
- editor: edit profile content, reviews and posts.
- analyst: read-only dashboards and exports.
- client_viewer: restricted read-only access to assigned client/location.

## Non-negotiable safeguards
- Strict tenant isolation in every database query and RLS policy.
- Provider credentials and Stripe secrets never reach browser code.
- Verify Stripe webhook signatures and make handlers idempotent.
- OAuth state/PKCE, token rotation, revocation and least-privilege scopes.
- Explicit sync status; never show demo data as live provider data.
- No fake Google sync, reviews, ratings, analytics or AI ranking claims.
- GDPR controls: data export, deletion workflow, retention policy, consent and auditability.
