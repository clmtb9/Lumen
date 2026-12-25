# Pipeline local de collecte, recoupement & vérification — Lumen (v1)

Ce pipeline fonctionne entièrement en **local-first** (Python 3.12+, bibliothèque standard uniquement, aucune dépendance externe, aucun backend distant). Il transforme des dossiers bruts déposés dans `pipeline/inbox/` (ou un flux RSS local/distant optionnel) en un **flux éditorial JSON validé** (`public/feeds/pipeline_feed.json`) directement fusionnable dans la PWA **sans jamais écraser les données personnelles** stockées dans IndexedDB.

## Architecture

- [`pipeline/collect.py`](../pipeline/collect.py) — Collecte & normalisation en paragraphes/chapitres adressables ; détecte `texte_absent` et `texte_tronque` (flag `is_truncated` ou ellipse courte de flux RSS).
- [`pipeline/corroborate.py`](../pipeline/corroborate.py) — Recoupement par famille de documents avec garde-fou **anti faux recoupement** (*indexation ≠ validation*) basé sur `origin_group` indépendant, construction de `SourceConflict` triés par robustesse méthodologique sans verdict, et routage strict des `UpdateEvent` sur les 3 canaux (`updates_tab`, `item_history`, `course_card`).
- [`pipeline/verify_highlights.py`](../pipeline/verify_highlights.py) — Détecteur déterministe et auditable des 3 catégories autorisées (`fait_conteste`, `cadre_manquant`, `cadrage_rhetorique`) avec filtre contractuel réutilisant `scripts/validate_model.py`.
- [`pipeline/build_bundle.py`](../pipeline/build_bundle.py) — Orchestrateur CLI effectuant une **double validation** (`validate_bundle`) avant toute écriture.
- [`pipeline/test_pipeline.py`](../pipeline/test_pipeline.py) — Tests unitaires Python (`unittest`).

## Règles anti faux recoupement

1. Deux sources partageant le même `origin_group` (ex. deux journaux reprenant la même dépêche d'agence) ne comptent que pour **1 seule origine**.
2. Au moins **2 `origin_group` indépendants** corroborant le fait (`corroborates_claim: true`) sont requis pour obtenir `recoupe_multi_sources`.
3. Si le contrôle textuel est `non_effectue` (`texte_absent`, `texte_tronque`, `format_non_analysable`), **0 annotation système** n'est produite.

## Commandes

```bash
# Exécuter le pipeline hors-ligne sur pipeline/inbox/
npm run pipeline:run

# Lancer les tests unitaires Python du pipeline
npm run pipeline:test
```

## Intégration dans la PWA

Dans l'onglet **Bibliothèque & Export** → section **Collecte & recoupement (pipeline local)** :
- **Appliquer le lot du pipeline (démo)** charge `/feeds/pipeline_feed.json`, valide les invariants et fusionne uniquement la couche éditoriale et système.
- **Importer un flux éditorial JSON** permet de fusionner n'importe quel fichier produit par `pipeline/build_bundle.py`.
- Les `personal_highlights`, `personal_notes`, `user_item_states`, `user_course_enrollments` et `pole_preferences` sont **strictement préservés**.
- Les `source_snapshots` ciblés sont synchronisés automatiquement et passent au statut `retracte` si une fiche ou source est rétractée.
