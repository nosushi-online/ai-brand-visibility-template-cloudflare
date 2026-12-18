# Palette et thèmes — heyBoss.HERE

La palette de marque est centralisée dans `app/app.css` sous forme de variables CSS.

## Thème clair

| Token | Valeur |
|---|---|
| `--bg-app` | `#F8FAFC` |
| `--bg-surface` | `#FFFFFF` |
| `--border-subtle` | `#E2E8F0` |
| `--text-primary` | `#0F172A` |
| `--text-secondary` | `#475569` |
| `--brand-primary` | `#4F46E5` |
| `--brand-accent` | `#F97316` |
| `--seo-up` | `#10B981` |
| `--seo-down` | `#EF4444` |

## Thème sombre

Activé lorsque `data-theme="dark"` est présent sur l'élément HTML.

| Token | Valeur |
|---|---|
| `--bg-app` | `#090D16` |
| `--bg-surface` | `#111827` |
| `--border-subtle` | `#1F2937` |
| `--text-primary` | `#F8FAFC` |
| `--text-secondary` | `#94A3B8` |
| `--brand-primary` | `#6366F1` |
| `--brand-accent` | `#FB923C` |
| `--seo-up` | `#34D399` |
| `--seo-down` | `#F87171` |

## Utilisation

- Les tokens Tailwind `bg-canvas`, `bg-surface`, `bg-brand`, `text-brand`, `text-success` et `text-danger` sont reliés aux variables CSS.
- Les composants partagés utilisent directement les variables pour les bordures, les textes et les états.
- Le sélecteur de thème de l'en-tête de l'application bascule entre clair et sombre et mémorise le choix dans `localStorage` sous `heyboss-theme`.
- Les pages marketing et le tableau de bord utilisent les mêmes tokens de marque.

Lors de la création de nouvelles vues, privilégier les tokens et éviter les couleurs hexadécimales ou classes Tailwind de couleur codées en dur. Les couleurs SEO doivent être réservées aux états positifs/négatifs, et l'orange à l'accent et aux actions secondaires.
