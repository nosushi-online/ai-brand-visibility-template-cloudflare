import { Outlet, NavLink, useSearchParams } from "react-router";
import type { Route } from "./+types/layout";
import { Header } from "~/components/header";
import { Sidebar, SidebarSection, SidebarNav, SidebarNavItem } from "~/components/sidebar";
import { ChartBar, ListBullets, Cube, Plus, House } from "@phosphor-icons/react";

export async function loader({ context, request }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const sites = ((await env.AEO_KV.get("sites", "json")) as any[]) ?? [];
  const url = new URL(request.url);
  const siteParam = url.searchParams.get("site");
  const activeSite = siteParam && sites.find((s: any) => s.domain === siteParam) ? siteParam : (sites[0]?.domain ?? "");
  return { sites, activeSite };
}

export type DashboardContext = { activeSite: string; sites: any[] };

export default function DashboardLayout({ loaderData }: Route.ComponentProps) {
  const { sites, activeSite } = loaderData;
  const [searchParams] = useSearchParams();
  const siteLink = (path: string) => {
    const params = new URLSearchParams(searchParams);
    if (activeSite) params.set("site", activeSite);
    if (path !== "/app/results") params.delete("testId");
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  };
  return <>
    <Header domain={activeSite} />
    <div className="flex min-h-[calc(100vh-58px)]">
      <Sidebar>
        <SidebarSection label="Espace de travail">
          <SidebarNav>
            <SidebarNavItem to="/app" icon={<House size={16}/>}>Vue d’ensemble</SidebarNavItem>
            <SidebarNavItem to="/app/setup" icon={<Plus size={16}/>}>Ajouter un site</SidebarNavItem>
          </SidebarNav>
        </SidebarSection>
        <SidebarSection label="Sites suivis">
          {sites.map((s: any) => <a key={s.domain} href={`/app/results?site=${encodeURIComponent(s.domain)}`} className={`mb-0.5 flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${s.domain === activeSite ? "bg-neutral-100 font-medium text-neutral-900" : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"}`}><span className="truncate">{s.domain}</span></a>)}
        </SidebarSection>
        <SidebarSection label="Analyse IA">
          <SidebarNav>
            <SidebarNavItem to={siteLink("/app/results")} icon={<ChartBar size={16}/>}>Résultats</SidebarNavItem>
            <SidebarNavItem to={siteLink("/app/prompts")} icon={<ListBullets size={16}/>}>Questions suivies</SidebarNavItem>
            <SidebarNavItem to={siteLink("/app/models")} icon={<Cube size={16}/>}>Modèles IA</SidebarNavItem>
          </SidebarNav>
        </SidebarSection>
      </Sidebar>
      <main className="min-w-0 flex-1 bg-canvas"><Outlet context={{ activeSite, sites } satisfies DashboardContext}/></main>
    </div>
  </>;
}
