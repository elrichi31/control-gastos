# Landing pública

Scope: only homepage and src/components/landing. Mode: Persuade. Never change dashboard, auth or email review.

## Direction contract
THESIS: Make the expense workflow memorable through a live, clearly illustrative product stage; avoid an icon grid dressed as a redesign.
OWN-WORLD: Expo informs composition and motion, not materials or palette. Use BethaSpend's existing global theme tokens: primary green, background, card, foreground, border and chart colors. No metallic reflections, pastel surfaces, gradients or inset highlights.
STORY: See a sample expense enter the ledger and update its budget; see the real app on desktop and phone; explore budget, recurring, category and statistics captures; register through existing links.
FIRST VIEWPORT: Expo-inspired three-part composition: left-aligned “Tu dinero. bajo control.” with solid brand-green emphasis and existing actions; a centred brand-green emblem inside a radial burst of rays and dots; supporting copy on the right; a row of category tiles below. No phone in the hero, no metallic or gradient surfaces. Mobile stacks copy, emblem and copy. All financial values are labeled illustrative.
FORM: Scroll-linked hero. On desktop the stage is sticky inside a 250vh track and scroll progress (0–1) drives CSS variables: six sample expenses travel from the burst into the emblem, a budget ring fills and a running total counts up, while the burst scales and fades. Below 1001px the layout stacks and progress follows page scroll. Reduced motion shows the finished state (no sticky, no travelling chips); the global pause stops the slow burst rotation only. Scroll entrances, large asymmetric panels, typographic interlude, immersive rounded closing CTA below the hero.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

No invented adoption metrics, logos, commercial claims or new dependencies. The hero stage is semantic, runtime-rendered sample product UI, not a copied Expo illustration. Validate actual hydrated components, desktop/mobile, themes and motion controls. Existing static-preview limitations do not count as interaction verification.

## Capturas de la app
Nicolas pidió el 2027-01-02 capturas reales en lugar de ilustraciones. Son las únicas imágenes de la portada: `public/landing/<nombre>-{light,dark}.webp`, mostradas por `AppShot` según el tema, siempre rotuladas como datos de ejemplo.

- Origen: la propia app compilada, con una cuenta inventada (Ana, `ana@example.com`) y respuestas de API simuladas. Nunca se captura una cuenta real.
- `resumen`: `/dashboard` a 1440×900, guardada a 2000 px de ancho. `resumen-movil`: `/dashboard` a 390×844, a 780 px.
- `presupuesto`, `categorias`, `recurrentes`: la tarjeta de cada pantalla a 390 px de ancho, a 712 px. `evolucion`: a 430 px de ancho, a 792 px.
- Al cambiar una de esas pantallas, hay que rehacer su captura en los dos temas y revisar el texto alternativo, que cita los montos.
- La app instalada no las guarda sin conexión (`globPublicPatterns` en `next.config.ts`).
