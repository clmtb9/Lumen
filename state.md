# État du projet — Lumen (v1)

**Date du rapport :** 2026-12-25 (UTC)  
**Branche :** `main` (alignée sur `origin/main`)  
**Dernier commit applicatif déployé :** `1388bc1` (`ci: déploiement PWA sur GitHub Pages via GitHub Actions`)  
**URL publique GitHub Pages :** https://clmtb9.github.io/Lumen/  
**Dernier run GitHub Actions :** [51833780406](https://github.com/clmtb9/Lumen/actions/runs/51833780406) — **succès** (`build` : 22 s, `deploy` : 10 s)

---

## 1. Historique des commits poussés

| Commit | Objet |
| :--- | :--- |
| `7585213` | `init: contrat des surlignages et modèle de données Lumen v1` |
| `4e5f8ea` | `feat: prototype PWA V1 (React, TypeScript, Vite, IndexedDB)` |
| `172d0b6` | `feat: pipeline local de collecte, recoupement et fusion non destructive` |
| `1388bc1` | `ci: déploiement PWA sur GitHub Pages via GitHub Actions` |

---

## 2. Avancement par jalon

| Jalon (feuille de route Bloc D) | Statut | Livrables principaux |
| :--- | :--- | :--- |
| 1. Verrouiller le contrat des 3 surlignages | **Terminé** | [`docs/contrat_surlignages.md`](docs/contrat_surlignages.md) (`fait_conteste`, `cadre_manquant`, `cadrage_rhetorique`, interdictions strictes, libellés d'états vides verrouillés) |
| 2. Modéliser les entités conceptuelles | **Terminé** | [`docs/modele_donnees.md`](docs/modele_donnees.md), [`schema/lumen.schema.json`](schema/lumen.schema.json) (Draft 2020-12), [`schema/examples/sample_bundle.json`](schema/examples/sample_bundle.json), [`scripts/validate_model.py`](scripts/validate_model.py) |
| 3. Prototype PWA V1 | **Terminé** | Application React + TypeScript + Vite + `vite-plugin-pwa` + IndexedDB (`lumen_v1`), design system Vanilla CSS papier/encre (clair/sombre, mobile-first), 3 tiroirs distincts, double badge séparé, encart *Limites & contre-arguments* (2 lignes + *Tout déplier*), vue *Carte / arbre libre* des cours, onglet *Mises à jour* filtré sur les critiques, export JSON/Markdown séparé |
| 4. Pipeline local de collecte & recoupement | **Terminé (socle V1)** | `pipeline/` (Python 3.12 stdlib : `collect.py`, `corroborate.py`, `verify_highlights.py`, `build_bundle.py`, `test_pipeline.py`), `pipeline/inbox/`, [`public/feeds/pipeline_feed.json`](public/feeds/pipeline_feed.json), [`src/domain/mergeEditorial.ts`](src/domain/mergeEditorial.ts), [`docs/pipeline_collecte.md`](docs/pipeline_collecte.md) |
| 5. Déploiement GitHub Pages + Actions | **Terminé** | Adaptation sous-chemin `VITE_BASE_PATH=/Lumen/` (`vite.config.ts`, `index.html`, `Navigation.tsx`, `LibrarySettingsView.tsx`, `public/.nojekyll`), [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) |

---

## 3. Arbitrages V1 verrouillés

1. **Stack technique :** React + TypeScript + Vite + PWA (`vite-plugin-pwa`) + IndexedDB, styles Vanilla CSS, tests Vitest.
2. **Mode lecture nue :** masque **uniquement** les surlignages système (`SystemAnnotation`) ; les surlignages et notes personnels restent visibles.
3. **Rappel léger Couche 3 (ignorable en 1 clic) :** dédié à la reprise/relecture sur les éléments marqués **« À revoir »** ; les contenus *prépublication / à chaud* conservent leur bandeau d'alerte dédié (Option B par pôle).
4. **Synchronisation V1 :** **local-first pur** (IndexedDB + import/export JSON et Markdown), sans backend distant.

---

## 4. Synthèse des vérifications

- **`npm run pipeline:test`** (`pipeline/test_pipeline.py`) : **7/7 tests Python passés** (local et CI).
- **`npm run pipeline:run`** (`pipeline/build_bundle.py --offline`) : **3 fiches traitées, 3 surlignages retenus (0 rejeté), 1 mise à jour critique** ; flux validé par `validate_bundle`.
- **`npm run validate:model`** (`scripts/validate_model.py --run-tests`) : schéma valide, bundle témoin valide, **7/7 tests négatifs rejetés comme attendu** (local et CI).
- **`npm test`** (Vitest : `lumen.test.ts`, `mergeEditorial.test.ts`) : **12/12 tests passés** (local et CI).
- **`VITE_BASE_PATH=/Lumen/ npm run build`** : **0 erreur TypeScript/Vite**, `dist/sw.js` (13 entrées précachées), `dist/manifest.webmanifest` (`id`/`start_url`/`scope` = `"/Lumen/"`), `dist/feeds/pipeline_feed.json` et `dist/.nojekyll` générés.
- **Vérifications navigateur** :
  - Prototype V1 + finitions (`4173`) : 0 erreur console, 3 tiroirs, double badge, *Mode lecture nue*, états vides exacts, rappel léger, mode sombre et mobile `390x844` sans débordement horizontal.
  - Fusion éditoriale non destructive : `+2 flash`, `1 flash mis à jour`, `+1 mise(s) à jour critique(s)`, notes/surlignages personnels intacts dans *Dossiers longs*.
  - Sous-chemin `/Lumen/` sur port vierge (`4174`) : 0 erreur console, icône `/Lumen/icons/lumen-icon.svg` (HTTP 200), manifeste `/Lumen/manifest.webmanifest` (HTTP 200), chargement et fusion réussis de `/Lumen/feeds/pipeline_feed.json`.
- **CI/CD GitHub Actions** : run `51833780406` en **succès** (`build` 22 s, `deploy` 10 s).

---

## 5. Limites connues & points de vigilance

- **Annotation d'avertissement GitHub Actions (non bloquante) :** GitHub force déjà Node 24 pour certaines actions v4/v5 (`actions/checkout@v4`, `actions/setup-node@v4`, `actions/setup-python@v5`, `actions/configure-pages@v5`, `actions/upload-artifact@v4`). À monter vers les versions majeures compatibles Node 24 lors d'un prochain entretien CI.
- **Collecte encore semi-manuelle :** le pipeline s'exécute hors-ligne sur `pipeline/inbox/` (la lecture RSS distante et CrossRef existent en CLI optionnel, désactivés avec `--offline`). Aucun scraping automatisé ni backend distant n'est en place (conformément au choix V1 local-first).
- **Données d'exemple :** le bundle de démonstration et `pipeline_feed.json` contiennent des fiches et URLs `example.org` représentatives des règles éditoriales, pas encore un corpus de veille quotidien réel.
- **Absence de synchronisation multi-appareils :** le transfert entre mobile et bureau passe actuellement par l'export/import JSON manuel (section *Bibliothèque & Export*).
- **Rendu des liens SPA :** Lumen n'utilise pas de routage URL multi-pages côté client (`/` sert toute l'app via onglets), ce qui évite les erreurs 404 au rechargement sur GitHub Pages.

---

## 6. Prochaines pistes (v2+)

1. **Module quiz / cartes mémoire (SRS)** branché sur les notions déjà lues et les notes personnelles (identifiants stables déjà prêts).
2. **Liens transversaux (`CrossLink`)** entre *Parcours de cours*, *Dossiers longs* et *Digest flash*.
3. **Automatisation optionnelle du pipeline** via un workflow GitHub Actions planifié (ou script local) alimentant un flux éditorial réel à partir de sources institutionnelles / revues choisies.
4. **Mise à jour des versions d'actions GitHub** pour supprimer l'avertissement de dépréciation Node 20.
