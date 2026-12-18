import { Link } from "react-router";
import { ArrowRight, MapPin, Star, Sparkles, ShieldCheck, CreditCard, Building2, ChartNoAxesCombined } from "lucide-react";

const features = [
  { icon: MapPin, title: "Google Business Profile", text: "Centralisez vos établissements, informations, horaires et publications dans un espace unique." },
  { icon: Star, title: "Avis clients", text: "Suivez les nouveaux avis, préparez des réponses et gardez la validation humaine." },
  { icon: Sparkles, title: "Présence dans les IA", text: "Structurez vos informations pour améliorer leur cohérence et leur compréhension par les assistants IA." },
  { icon: ChartNoAxesCombined, title: "Pilotage & rapports", text: "Suivez la qualité de vos fiches, votre réputation et vos actions prioritaires." },
  { icon: Building2, title: "Multi-établissements", text: "Gérez plusieurs lieux, marques et espaces clients avec des rôles dédiés." },
  { icon: CreditCard, title: "Abonnements Stripe", text: "Des offres simples, une facturation récurrente et des limites gérées côté serveur." },
];

const plans = [
  { name: "Starter", price: "19 €", detail: "1 établissement · 1 utilisateur" },
  { name: "Pro", price: "49 €", detail: "5 établissements · 3 utilisateurs" },
  { name: "Agency", price: "99 €", detail: "25 établissements · 10 utilisateurs" },
];

export default function MarketingPage() {
  return (
    <main className="min-h-screen bg-[#0b1020] text-white">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link to="/" className="text-xl font-bold tracking-tight">heyBoss<span className="text-violet-400">.HERE</span></Link>
        <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
          <a href="#fonctionnalites" className="hover:text-white">Fonctionnalités</a>
          <a href="#tarifs" className="hover:text-white">Tarifs</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
        </nav>
        <Link to="/app" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">Accéder à l’application</Link>
      </header>

      <section className="mx-auto grid max-w-7xl gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:px-10 lg:pt-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-4 py-2 text-xs font-medium text-violet-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Gestion de présence locale & IA
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.06] tracking-tight sm:text-6xl lg:text-7xl">Votre entreprise, <span className="bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">visible partout.</span></h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">Pilotez vos fiches Google, vos avis clients et la cohérence de vos informations pour les moteurs de recherche et les assistants IA. Un seul espace. Tous vos établissements.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/app" className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-6 py-3.5 text-sm font-semibold shadow-lg shadow-violet-950/40 hover:bg-violet-400">Découvrir le tableau de bord <ArrowRight size={17} /></Link>
            <a href="#fonctionnalites" className="rounded-full border border-white/15 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10">Explorer les fonctionnalités</a>
          </div>
          <p className="mt-5 text-xs text-slate-500">Les connexions Google et les paiements seront activés après configuration des accès officiels.</p>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-4 shadow-2xl shadow-violet-950/30">
          <div className="rounded-2xl bg-[#111a2e] p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-5">
              <div><p className="text-sm font-semibold">Vue d’ensemble</p><p className="mt-1 text-xs text-slate-400">Espace de démonstration</p></div>
              <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300">Aperçu</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[["Établissements","12","+2 ce mois"],["Avis à traiter","8","3 nouveaux"],["Note moyenne","4,8 / 5","+0,2"],["Santé des fiches","92 %","Très bon"]].map(([label,value,sub]) => <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-3 text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-emerald-300">{sub}</p></div>)}
            </div>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Actions recommandées</p><ShieldCheck size={18} className="text-violet-300" /></div>
              {["Compléter les horaires exceptionnels","Répondre aux 3 derniers avis","Ajouter une FAQ à votre profil IA"].map((item,i)=><div key={item} className="flex items-center gap-3 border-t border-white/10 py-3 text-xs text-slate-300"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-400/10 text-violet-200">{i+1}</span>{item}</div>)}
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="bg-[#f7f8fc] px-6 py-24 text-slate-900 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[.18em] text-violet-600">Une plateforme unifiée</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight">Tout ce qu’il faut pour gérer votre présence locale.</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Icon size={21}/></div><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section id="tarifs" className="px-6 py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="text-center"><p className="text-sm font-semibold uppercase tracking-[.18em] text-violet-300">Tarifs transparents</p><h2 className="mt-4 text-4xl font-semibold">Grandissez à votre rythme.</h2><p className="mt-4 text-slate-400">Tarifs indicatifs, facturation Stripe à configurer avant commercialisation.</p></div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">{plans.map((p,i)=><article key={p.name} className={`rounded-2xl border p-7 ${i===1?"border-violet-400 bg-violet-400/10":"border-white/10 bg-white/[0.03]"}`}><h3 className="text-lg font-semibold">{p.name}</h3><p className="mt-6 text-4xl font-semibold">{p.price}<span className="text-sm font-normal text-slate-400"> / mois</span></p><p className="mt-3 text-sm text-slate-400">{p.detail}</p><Link to="/app" className="mt-8 inline-flex w-full items-center justify-center rounded-full border border-white/15 px-4 py-3 text-sm font-semibold hover:bg-white/10">Choisir {p.name}</Link></article>)}</div>
        </div>
      </section>

      <section id="faq" className="border-t border-white/10 px-6 py-16 lg:px-10"><div className="mx-auto max-w-3xl"><h2 className="text-2xl font-semibold">Une présence IA sans promesses artificielles.</h2><p className="mt-4 leading-7 text-slate-400">heyBoss.HERE aide à structurer les informations de votre entreprise et à mesurer des observations de visibilité. Il ne s’agit pas d’un accès officiel au ChatGPT Business Hub et aucun classement dans ChatGPT ou un autre assistant n’est garanti.</p></div></section>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} heyBoss.HERE · Gestion de présence locale et visibilité IA.</footer>
    </main>
  );
}
