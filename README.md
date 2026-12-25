# Lumen (v1)

**Lumen** est une application web progressive (PWA) personnelle de lecture calme, de veille vérifiée, de dossiers longs et de parcours de cours.

Elle ne promet jamais une « vérité absolue » : son objectif est la **traçabilité de preuve**, la **transparence méthodologique** et le **signalement explicite des zones grises**, sans fil infini ni notifications anxiogènes.

## Statut actuel

**Prototype PWA V1 — Local-first (React + TypeScript + Vite + IndexedDB)**

- **3 tiroirs distincts** : *Digest flash* (3–5 min, maturité temporelle active, `Cadrage rhétorique` masqué par défaut), *Dossiers longs* (reprise exacte au paragraphe, barre locale, conflits en parallèle), *Parcours de cours* (fiche d'identité, vue séquencée + carte/arbre libre, prérequis conseillés non bloquants, **sans** maturité temporelle).
- **Double lecture des badges** : nature du document et état de contrôle strictement séparés.
- **Encart permanent « Limites & contre-arguments »** : 2 lignes max par défaut avec bouton *« Tout déplier »*.
- **Contrat des 3 surlignages** (`fait_conteste`, `cadre_manquant`, `cadrage_rhetorique`) et **états vides transparents** verrouillés mot pour mot.
- **Mode lecture nue** : masque **uniquement** les surlignages système ; les surlignages et notes personnels restent visibles.
- **Rappel léger Couche 3** : dédié à la reprise/relecture sur les éléments **« À revoir »** (ignorable en 1 clic) ; bandeau dédié pour les prépublications/sujets controversés (Option B par pôle).
- **Local-first pur** : persistance IndexedDB (`lumen_v1`), précaching hors-ligne via `vite-plugin-pwa`, import/export ouvert JSON et Markdown séparant strictement les annotations système des notes personnelles.

## Commandes

```bash
npm install                # Installer les dépendances
npm run dev                # Serveur de développement Vite
npm run test               # Tests unitaires Vitest
npm run build              # Vérification TypeScript + build Vite + Service Worker PWA
npm run preview            # Prévisualiser le build de production
npm run validate:model     # Valider le JSON Schema, sample_bundle.json et les tests négatifs
npm run pipeline:run       # Collecter/recouper pipeline/inbox/ et générer public/feeds/pipeline_feed.json
npm run pipeline:test      # Tests unitaires Python du pipeline
```

## Déploiement GitHub Pages

La PWA est déployée automatiquement via [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) sur :

- **https://clmtb9.github.io/Lumen/**

Pour tester localement le build sous le même sous-chemin :

```bash
VITE_BASE_PATH=/Lumen/ npm run build
VITE_BASE_PATH=/Lumen/ npm run preview
```

## Arborescence

- [AGENT.md](AGENT.md) — Directives éditoriales, produit et techniques.
- [cahier_des_charges_lumen.md](cahier_des_charges_lumen.md) — Cahier des charges fonctionnel consolidé.
- [state.md](state.md) — Rapport d'état courant du projet et du déploiement.
- [docs/contrat_surlignages.md](docs/contrat_surlignages.md) — Contrat normatif des 3 surlignages automatiques et des états vides.
- [docs/modele_donnees.md](docs/modele_donnees.md) — Modèle conceptuel des données v1, arbitrages V1 validés et contrat d'export.
- [docs/pipeline_collecte.md](docs/pipeline_collecte.md) — Pipeline local de collecte, recoupement anti faux recoupement et fusion non destructive.
- [schema/lumen.schema.json](schema/lumen.schema.json) — JSON Schema Draft 2020-12.
- [schema/examples/sample_bundle.json](schema/examples/sample_bundle.json) — Jeu témoin unique (également chargé au premier lancement de la PWA).
- [scripts/validate_model.py](scripts/validate_model.py) — Validateur Python stdlib avec tests négatifs.
- `pipeline/` — Collecte, recoupement, détection contractuelle et CLI Python stdlib.
- `src/` — Application React/TypeScript (domaine, stockage IndexedDB, design system Vanilla CSS, composants et vues).
