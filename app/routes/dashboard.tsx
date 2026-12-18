import { Link } from "react-router";
import type { ElementType } from "react";
import type { Route } from "./+types/dashboard";
import { ArrowUpRight, Buildings, ChartLineUp, MagnifyingGlass, Plus, Sparkle, Star } from "@phosphor-icons/react";

type Site = { domain: string; brandName?: string; addedAt?: string };
type Result = { id: string; timestamp: string; rate: number; modelCount: number };

export async function loader({ context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const sites = ((await env.AEO_KV.get("sites", "json")) as Site[] | null) ?? [];
  const histories = await Promise.all(sites.map(async (site) => ({
    site,
    results: ((await env.AEO_KV.get(`site:${site.domain}:results`, "json")) as Result[] | null) ?? [],
  })));
  const checks = histories.flatMap(({ site, results }) => results.map((result) => ({ ...result, domain: site.domain, brandName: site.brandName ?? site.domain })));
  checks.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const latest = checks[0] ?? null;
  const average = checks.length ? checks.reduce((sum, item) => sum + item.rate, 0) / checks.length : null;
  return { sites, checks: checks.slice(0, 6), latest, average, totalChecks: checks.length };
}

export function meta() {
  return [{ title: "Tableau de bord | heyBoss.HERE" }];
}

function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: ElementType }) {
  return <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
    <div className="flex items-center justify-between"><p className="text-sm text-[var(--text-secondary)]">{label}</p><span className="rounded-xl bg-[var(--brand-primary)]/10 p-2 text-[var(--brand-primary)]"><Icon size={19}/></span></div>
    <p className="mt-4 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">{value}</p>
    <p className="mt-1 text-xs text-[var(--text-secondary)]">{note}</p>
  </article>;
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { sites, checks, latest, average, totalChecks } = loaderData;
  return <main className="min-h-full bg-canvas px-5 py-8 sm:px-8 lg:px-10">
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-[var(--brand-primary)]">Espace de pilotage</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">Bonjour, bienvenue sur heyBoss.HERE</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">Suivez vos sites et vos observations de visibilité dans les assistants IA.</p></div>
        <Link to="/app/setup" className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:brightness-110"><Plus size={17}/> Ajouter un site</Link>
      </div>
      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Sites suivis" value={String(sites.length)} note="Domaines configurés dans cet espace" icon={Buildings}/>
        <Metric label="Analyses réalisées" value={String(totalChecks)} note="Historique des vérifications enregistrées" icon={MagnifyingGlass}/>
        <Metric label="Taux de mention moyen" value={average === null ? "—" : `${Math.round(average * 100)} %`} note="Moyenne des analyses disponibles" icon={ChartLineUp}/>
        <Metric label="Dernière analyse" value={latest ? new Date(latest.timestamp).toLocaleDateString("fr-FR") : "—"} note={latest ? latest.domain : "Aucune analyse pour le moment"} icon={Sparkle}/>
      </section>
      <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
        <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4"><div><h2 className="font-semibold text-[var(--text-primary)]">Sites suivis</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Vos domaines configurés</p></div><Link to="/app/setup" className="text-sm font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary)]">Ajouter un site</Link></div>
          {sites.length ? <div className="divide-y divide-[var(--border-subtle)]">{sites.map((site) => <div key={site.domain} className="flex items-center justify-between gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[var(--text-primary)]">{site.brandName || site.domain}</p><p className="mt-1 truncate text-xs text-[var(--text-secondary)]">{site.domain}</p></div><Link to={`/app/results?site=${encodeURIComponent(site.domain)}`} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary)]">Voir les résultats <ArrowUpRight size={15}/></Link></div>)}</div> : <div className="px-6 py-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"><Buildings size={23}/></div><h3 className="mt-4 font-semibold text-[var(--text-primary)]">Aucun site configuré</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--text-secondary)]">Ajoutez le site de votre entreprise pour commencer à préparer vos analyses de présence dans les assistants IA.</p><Link to="/app/setup" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110"><Plus size={16}/> Configurer mon premier site</Link></div>}
        </section>
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center gap-2"><Star size={18} className="text-[var(--brand-primary)]"/><h2 className="font-semibold text-[var(--text-primary)]">Dernières analyses</h2></div>
          {checks.length ? <div className="mt-4 space-y-4">{checks.map((check) => <div key={check.id} className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3 last:border-0"><div className="min-w-0"><p className="truncate text-sm font-medium text-[var(--text-primary)]">{check.brandName}</p><p className="mt-1 text-xs text-[var(--text-secondary)]">{new Date(check.timestamp).toLocaleString("fr-FR")}</p></div><span className="rounded-full bg-[var(--brand-primary)]/10 px-3 py-1 text-sm font-semibold text-[var(--brand-primary)]">{Math.round(check.rate * 100)} %</span></div>)}</div> : <p className="mt-4 text-sm leading-6 text-[var(--text-secondary)]">Vos analyses terminées apparaîtront ici. Les résultats représentent des observations ponctuelles et ne garantissent aucun classement dans un assistant IA.</p>}
        </section>
      </div>
      <div className="mt-6 rounded-2xl border border-[var(--brand-accent)]/30 bg-[var(--brand-accent)]/10 px-5 py-4 text-sm leading-6 text-[var(--text-primary)]"><strong>À savoir :</strong> le taux de mention est calculé à partir des réponses observées lors de vos tests. Il ne constitue pas une mesure officielle des plateformes et ne garantit pas la visibilité future de votre entreprise.</div>
    </div>
  </main>;
}
