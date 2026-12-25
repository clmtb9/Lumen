# État du projet — Lumen (v1.1)

**Date du rapport :** 2026-12-25 (UTC)  
**Branche :** `main` (commit local v1.1 prêt à pousser sur `origin/main`)  
**Dernier déploiement GitHub Pages en ligne :** https://clmtb9.github.io/Lumen/ (run [51833780406](https://github.com/clmtb9/Lumen/actions/runs/51833780406) sur `1388bc1` — un push déclenchera le déploiement v1.1)

---

## 1. Nouveautés intégrées dans cette mise à jour (v1.1)

### Documents de référence remplacés
- `AGENT.md` et `cahier_des_charges_lumen.md` mis à jour à l'identique depuis les versions **v1.1** fournies (`diff -u` vide).

### Volet 1 — Fonctionnalités hybrides & robustesse
1. **Digest flash renouvelable** (`src/domain/dailyRotation.ts`, `DigestFlashView.tsx`) : lot quotidien de 3 fiches variées par pôle + bouton **« Renouveler le lot du jour »** qui ne remplace jamais les fiches sauvegardées, annotées ou marquées *À revoir* (`5` fiches témoins au lieu de `2`).
2. **Pilotage des thèmes (`focusPriority`)** (`src/domain/focusPriority.ts`, `LibrarySettingsView.tsx`, `DossiersView.tsx`, `CoursesView.tsx`) : priorité `prioritaire` | `normal` | `pause` par pôle et sous-thème, persistée dans IndexedDB (`topic_focus`, `DB_VERSION = 2`), remontant les thèmes prioritaires et masquant les pauses sans perte de progression ni blocage du *Digest flash*.
3. **Recherche transversale à 2 niveaux** (`src/domain/search.ts`, `SearchModal.tsx`) :
   - **Niveau 1 (hors-ligne, instantané)** : recherche dans titres, thèmes, périmètres, paragraphes, notes personnelles, extraits archivés et sources (`Local`).
   - **Niveau 2 (à la demande)** : bouton **« Explorer ce sujet »** interrogeant CrossRef en ligne (avec repli hors-ligne gracieux) et proposant une piste de dossier ou une ébauche de parcours `ai_grounded`, clairement badgées *Proposition à explorer / vérifier*.
4. **Origine explicite sur les cours** : `synthesis_mode: "ai_grounded"`, `reference_source_ids` (3 sources par parcours) et `source_refs` par leçon/chapitre dans le schéma JSON, le validateur Python (8e test négatif), le pipeline et l'UI.
5. **Migration & résilience `lumen_v1`** : `migrateBundleToV11` (migration douce `1.0.0` → `1.1.0`), validation d'import renforcée (`limits_box`, conflits sans verdict, ancres numériques) et repli gracieux `resolveAnchor` (`exact` / `relocated` / `detached` avec encart discret si un texte évolue).

### Volet 2 — Refonte graphique monochrome `@laruche`
- Tokens exacts dans `src/styles/tokens.css` : sombre par défaut (`#0E0E10` / `#18181B` / `#FAFAFA`), clair (`#F6F6F7` / `#FFFFFF` / `#111113`), statuts sémantiques limités à `--ok: #22C55E` et `--bad: #EF4444`.
- Typographie `Inter`, `15px`, `tabular-nums`, conteneur centré `max-width: 760px`, rayons squircle (`24px`, `20px`, `16px`, `14px`, `12px`), bordures `1px`–`1.5px`, zéro ombre portée lourde (sauf toast).
- Header `@laruche` (`30×30` squircle monochrome + `Lumen` à gauche ; pastille statut `9px`, recherche, thème et réglages à droite), icônes SVG monoline `stroke-width="2"`.
- Icônes PWA régénérées en monochrome charbon/blanc (`public/icons/lumen-icon.svg`, `icon-192.png`, `icon-512.png`).

---

## 2. Synthèse des vérifications (v1.1)

- **`npm run pipeline:test`** : **7/7 tests Python passés**.
- **`npm run pipeline:run`** : **3 fiches traitées, 3 surlignages retenus (0 rejeté), 1 mise à jour critique** (`schema_version: 1.1.0`).
- **`npm run validate:model`** : schéma v1.1 valide, bundle témoin v1.1 valide (`5` flashes, `2` dossiers, `2` cours `ai_grounded`), **8/8 tests négatifs rejetés**.
- **`npm test`** (Vitest : `lumen.test.ts`, `mergeEditorial.test.ts`, `v11.test.ts`) : **17/17 tests passés**.
- **`VITE_BASE_PATH=/Lumen/ npm run build`** : **0 erreur TypeScript/Vite**, `dist/sw.js` (13 entrées précachées), `dist/manifest.webmanifest` scopé à `/Lumen/`.
- **Contrôle navigateur sur port vierge (`http://127.0.0.1:4175/Lumen/`)** : **0 erreur console**, container `760px`, rotation quotidienne protégeant `df-elec-2026`, recherche locale + exploration CrossRef en ligne fonctionnelles, `focusPriority` (`pause` masquée avec repli non destructif, `prioritaire` en tête), badges `ai_grounded` + `source_refs` sans maturité temporelle sur les cours, mode sombre/clair nets, mobile `390x844` sans débordement horizontal.

---

## 3. Limites connues & prochaines pistes

- **Déploiement v1.1** : la version en ligne sur GitHub Pages correspond encore à `1388bc1` (v1) tant que le commit v1.1 n'est pas poussé sur `origin/main`.
- **Pipeline de veille réelle** : la recherche niveau 2 interroge déjà l'API publique CrossRef à la demande ; le pipeline périodique `pipeline/` fonctionne encore sur `pipeline/inbox/` (connecteurs RSS/CrossRef optionnels en CLI, `--offline` par défaut).
- **Avertissement CI Node 20 (non bloquant)** : montée de version des actions GitHub v4/v5 à prévoir lors d'un prochain entretien.
- **Évolutions v2+** : cartes mémoire / quiz (SRS) branchés sur les notes et lectures, liens transversaux (`CrossLink`) entre tiroirs.
