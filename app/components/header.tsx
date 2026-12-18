import { useEffect, useState } from "react";
import { Moon, Sun } from "@phosphor-icons/react";

export function Header({ domain }: { domain?: string }) {
	const [theme, setTheme] = useState<"light" | "dark">("light");

	useEffect(() => {
		const saved = window.localStorage.getItem("heyboss-theme");
		const initial = saved === "dark" ? "dark" : "light";
		setTheme(initial);
		document.documentElement.dataset.theme = initial;
	}, []);

	function toggleTheme() {
		const next = theme === "light" ? "dark" : "light";
		setTheme(next);
		document.documentElement.dataset.theme = next;
		window.localStorage.setItem("heyboss-theme", next);
	}

	return (
		<header className="sticky top-0 z-50 h-[58px] bg-surface border-b border-[var(--border-subtle)] flex items-center px-4 sm:px-6">
			<div className="flex items-center gap-3 flex-1 min-w-0">
				<a href="/app" className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
					heyBoss<span className="text-[var(--brand-primary)]">.HERE</span>
				</a>
				{domain && <span className="truncate text-sm text-[var(--text-secondary)]">· {domain}</span>}
			</div>
			<button
				type="button"
				onClick={toggleTheme}
				aria-label={theme === "light" ? "Activer le thème sombre" : "Activer le thème clair"}
				aria-pressed={theme === "dark"}
				className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface text-[var(--text-secondary)] transition-colors hover:bg-canvas hover:text-[var(--text-primary)]"
			>
				{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
			</button>
		</header>
	);
}
