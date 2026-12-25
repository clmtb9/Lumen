# Lumen (v1)

**Lumen** est une application web progressive (PWA) personnelle de lecture calme, de veille vérifiée, de dossiers longs et de parcours de cours.

Elle ne promet jamais une « vérité absolue » : son objectif est la **traçabilité de preuve**, la **transparence méthodologique** et le **signalement explicite des zones grises**, sans fil infini ni notifications anxiogènes.

## Statut actuel

**Lumen v1.1 — Local-first hybride & Design System monochrome `@laruche` (React + TypeScript + Vite + IndexedDB)**

- **3 tiroirs distincts** :
  - *Digest flash* (3–5 min, lot quotidien renouvelable via **« Renouveler le lot du jour »** sans écraser les fiches sauvegardées/annotées/à revoir, maturité temporelle active, `Cadrage rhétorique` masqué par défaut).
  - *Dossiers longs* (reprise exacte au paragraphe, barre locale, conflits en parallèle, pilotés par `focusPriority`).
  - *Parcours de cours* (`synthesis_mode: 'ai_grounded'` avec `source_refs` par chapitre, fiche d'identité, vue séquencée + carte/arbre libre, prérequis conseillés non bloquants, **sans** maturité temporelle).
- **Pilotage des thèmes (`focusPriority`)** : `prioritaire` | `normal` | `pause` sur chaque pôle et sous-thème dans IndexedDB (`lumen_v1`, migration douce `schemaVersion: '1.1.0'`).
- **Recherche transversale à 2 niveaux** : locale instantanée (hors-ligne, IndexedDB) + exploration en ligne à la demande (**« Explorer ce sujet »**, CrossRef public) avec distinction visuelle explicite.
- **Double lecture des badges & encart permanent « Limites & contre-arguments »** : 2 lignes max par défaut + *« Tout déplier »*.
- **Contrat des 3 surlignages & robustesse** : `fait_conteste`, `cadre_manquant`, `cadrage_rhetorique`, états vides verrouillés mot pour mot, repli gracieux si un ancrage se décale après mise à jour de texte.
- **Mode lecture nue** : masque **uniquement** les surlignages système ; surlignages et notes personnels restent visibles.
- **UI monochrome `@laruche`** : double thème (sombre par défaut `#0E0E10` / `#18181B`, clair `#F6F6F7` / `#FFFFFF`), `Inter`, `tabular-nums`, conteneur `760px`, rayons squircle (`24px`/`20px`/`16px`/`14px`/`12px`).
- **Déployée sur GitHub Pages** via GitHub Actions : https://clmtb9.github.io/Lumen/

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
