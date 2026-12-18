import { Link } from "react-router";
import { ArrowRight, MapPin, Star, Sparkle, ShieldCheck, CreditCard, Buildings, ChartLineUp } from "@phosphor-icons/react";

const features = [
  { icon: MapPin, title: "Google Business Profile", text: "Centralisez vos établissements, informations, horaires et publications dans un espace unique." },
  { icon: Star, title: "Avis clients", text: "Suivez les nouveaux avis, préparez des réponses et gardez la validation humaine." },
  { icon: Sparkle, title: "Présence dans les IA", text: "Structurez vos informations pour améliorer leur cohérence et leur compréhension par les assistants IA." },
  { icon: ChartLineUp, title: "Pilotage & rapports", text: "Suivez la qualité de vos fiches, votre réputation et vos actions prioritaires." },
  { icon: Buildings, title: "Multi-établissements", text: "Gérez plusieurs lieux, marques et espaces clients avec des rôles dédiés." },
  { icon: CreditCard, title: "Abonnements Stripe", text: "Des offres simples, une facturation récurrente et des limites gérées côté serveur." },
];

const plans = [
  { name: "Starter", price: "19 €", detail: "1 établissement · 1 utilisateur" },
  { name: "Pro", price: "49 €", detail: "5 établissements · 3 utilisateurs" },
  { name: "Agency", price: "99 €", detail: "25 établissements · 10 utilisateurs" },
];

export default function MarketingPage() {
  return (
    <main className="min-h-screen bg-canvas text-[var(--text-primary)]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link to="/" className="text-xl font-bold tracking-tight">heyBoss<span className="text-[var(--brand-primary)]">.HERE</span></Link>
        <nav className="hidden items-center gap-8 text-sm text-[var(--text-secondary)] md:flex">
          <a href="#fonctionnalites" className="hover:text-[var(--brand-primary)]">Fonctionnalités</a>
          <a href="#tarifs" className="hover:text-[var(--brand-primary)]">Tarifs</a>
          <a href="#faq" className="hover:text-[var(--brand-primary)]">FAQ</a>
        </nav>
        <Link to="/app" className="rounded-full border border-[var(--border-subtle)] px-5 py-2.5 text-sm font-semibold hover:bg-[var(--bg-app)]">Accéder à l’application</Link>
      </header>

      <section className="mx-auto grid max-w-7xl gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:px-10 lg:pt-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--brand-primary)]/20 bg-[var(--brand-primary)]/10 px-4 py-2 text-xs font-medium text-[var(--brand-primary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--seo-up)]" /> Gestion de présence locale & IA
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.06] tracking-tight sm:text-6xl lg:text-7xl">Votre entreprise, <span className="bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-accent)] bg-clip-text text-transparent">visible partout.</span></h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[var(--text-secondary)]">Pilotez vos fiches Google, vos avis clients et la cohérence de vos informations pour les moteurs de recherche et les assistants IA. Un seul espace. Tous vos établissements.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/app" className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-primary)] px-6 py-3.5 text-sm font-semibold shadow-lg shadow-indigo-950/20 hover:brightness-110">Découvrir le tableau de bord <ArrowRight size={17} /></Link>
            <a href="#fonctionnalites" className="rounded-full border border-[var(--border-subtle)] px-6 py-3.5 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-app)]">Explorer les fonctionnalités</a>
          </div>
          <p className="mt-5 text-xs text-[var(--text-secondary)]">Les connexions Google et les paiements seront activés après configuration des accès officiels.</p>
        </div>

        <div className="rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-2xl shadow-slate-200/60">
          <div className="rounded-2xl bg-[var(--bg-app)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-5">
              <div><p className="text-sm font-semibold">Vue d’ensemble</p><p className="mt-1 text-xs text-[var(--text-secondary)]">Espace de démonstration</p></div>
              <span className="rounded-full bg-[var(--seo-up)]/10 px-3 py-1 text-xs text-[var(--seo-up)]">Aperçu</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[["Établissements","12","+2 ce mois"],["Avis à traiter","8","3 nouveaux"],["Note moyenne","4,8 / 5","+0,2"],["Santé des fiches","92 %","Très bon"]].map(([label,value,sub]) => <div key={label} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><p className="text-xs text-[var(--text-secondary)]">{label}</p><p className="mt-3 text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-[var(--seo-up)]">{sub}</p></div>)}
            </div>
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Actions recommandées</p><ShieldCheck size={18} className="text-[var(--brand-primary)]" /></div>
              {["Compléter les horaires exceptionnels","Répondre aux 3 derniers avis","Ajouter une FAQ à votre profil IA"].map((item,i)=><div key={item} className="flex items-center gap-3 border-t border-[var(--border-subtle)] py-3 text-xs text-[var(--text-secondary)]"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">{i+1}</span>{item}</div>)}
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="bg-[var(--bg-app)] px-6 py-24 text-[var(--text-primary)] lg:px-10">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[.18em] text-[var(--brand-primary)]">Une plateforme unifiée</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight">Tout ce qu’il faut pour gérer votre présence locale.</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-sm"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"><Icon size={21}/></div><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section id="tarifs" className="px-6 py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="text-center"><p className="text-sm font-semibold uppercase tracking-[.18em] text-[var(--brand-primary)]">Tarifs transparents</p><h2 className="mt-4 text-4xl font-semibold">Grandissez à votre rythme.</h2><p className="mt-4 text-[var(--text-secondary)]">Tarifs indicatifs, facturation Stripe à configurer avant commercialisation.</p></div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">{plans.map((p,i)=><article key={p.name} className={`rounded-2xl border p-7 ${i===1?"border-[var(--brand-primary)] bg-[var(--brand-primary)]/10":"border-[var(--border-subtle)] bg-[var(--bg-surface)]"}`}><h3 className="text-lg font-semibold">{p.name}</h3><p className="mt-6 text-4xl font-semibold">{p.price}<span className="text-sm font-normal text-[var(--text-secondary)]"> / mois</span></p><p className="mt-3 text-sm text-[var(--text-secondary)]">{p.detail}</p><Link to="/app" className="mt-8 inline-flex w-full items-center justify-center rounded-full border border-[var(--border-subtle)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg-app)]">Choisir {p.name}</Link></article>)}</div>
        </div>
      </section>

      <section id="faq" className="border-t border-[var(--border-subtle)] px-6 py-16 lg:px-10"><div className="mx-auto max-w-3xl"><h2 className="text-2xl font-semibold">Une présence IA sans promesses artificielles.</h2><p className="mt-4 leading-7 text-[var(--text-secondary)]">heyBoss.HERE aide à structurer les informations de votre entreprise et à mesurer des observations de visibilité. Il ne s’agit pas d’un accès officiel au ChatGPT Business Hub et aucun classement dans ChatGPT ou un autre assistant n’est garanti.</p></div></section>
      <footer className="border-t border-[var(--border-subtle)] px-6 py-8 text-center text-xs text-[var(--text-secondary)]">© {new Date().getFullYear()} heyBoss.HERE · Gestion de présence locale et visibilité IA.</footer>
    </main>
  );
}
