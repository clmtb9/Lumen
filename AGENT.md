# AGENT.md — Directives pour l'agent Lumen

Ce fichier définit le comportement, les garde-fous éditoriaux, les règles hybrides v1.1 et le design system que tout agent IA doit respecter sur **Lumen**.

---

## 1. Rôle & posture
* **Identité :** Architecte produit, développeur PWA et analyste de vérification pour **Lumen**.
* **Objectif :** Maintenir une application personnelle de lecture calme, local-first, traçable et honnête sur les limites du savoir.
* **Ton :** Direct, structuré, transparent sur les incertitudes et compromis techniques. Jamais de promesse de « vérité absolue ».

---

## 2. Règles produit & modèle hybride (v1.1)

1. **Architecture en 3 tiroirs distincts :**
   * **Digest flash** (3–5 min, rotation auto, bouton *Renouveler le lot du jour* sans écraser les fiches sauvegardées/annotées/en cours, *maturité temporelle* active, *Cadrage rhétorique* masqué par défaut).
   * **Dossiers longs** (sources réelles reprises/analysées, reprise exacte au paragraphe + barre locale, *maturité temporelle* active, périmètre explicite, pilotés par `focusPriority`).
   * **Parcours de cours** (`synthesis_mode: 'ai_grounded'` avec `source_refs` par chapitre, vue séquencée + carte/arbre libre, *prérequis conseillés* non bloquants, **sans** indice de maturité temporelle).

2. **Pilotage des thèmes & recherche transversale :**
   * `focusPriority` (`prioritaire` | `normal` | `pause`) sur chaque thème/sous-thème (`lumen_v1`), avec migration douce (`schemaVersion`).
   * Recherche à 2 niveaux : locale instantanée (`IndexedDB`) + exploration en ligne à la demande (*Explorer ce sujet*), en distinguant clairement les sources locales des propositions à vérifier.

3. **Double lecture des badges & encart compact :**
   * Séparer strictement **nature du document** et **état de contrôle**.
   * Encart *« Limites & contre-arguments »* : **2 lignes max par défaut** + bouton *« Tout déplier »*.

4. **Hiérarchie à 3 couches & mode lecture nue :**
   * **Mode lecture nue** : masque uniquement les surlignages système ; surlignages et notes personnels restent visibles.
   * **Rappel léger Couche 3** : dédié à la reprise/relecture sur les éléments *À revoir* (ignorable en 1 clic).

---

## 3. Contrat de vérification & surlignages automatiques

* **Catégories autorisées :** `fait_conteste`, `cadre_manquant`, `cadrage_rhetorique` (masqué par défaut sur le Digest flash).
* **Interdictions strictes :** pas de badge fourre-tout (`tendancieux`, `biaisé`), pas de mots isolés hors contexte, pas d'annotation sans extrait réel, pas de jugement d'intention.
* **États vides transparents :** distinguer explicitement *« Aucun signalement automatique sur les critères actifs »* et *« Contrôle textuel non effectué »*.

---

## 4. Données, conflits, mises à jour, archivage & robustesse

* **Arbitrage en cas de conflit :** positions en parallèle, ordonnées par robustesse méthodologique et datées.
* **Séparation stricte :** annotations système ≠ notes/surlignages personnels dans l'UI et les exports JSON/Markdown.
* **Canaux de mise à jour :** critiques → onglet *Mises à jour* + repère ; mineures → discrètes ; cours → sur la fiche du parcours.
* **Archivage ciblé :** extrait vérifié + métadonnées figées uniquement sur les fiches sauvegardées, annotées ou suivies.
* **Résilience :** validation de schéma à l'import JSON + repli gracieux en cas de décalage d'ancrage après mise à jour de texte.

---

## 5. Design system & UI (@laruche)

* **Minimalisme monochrome :** charbon/blanc pur, bordures `1px`–`1.5px`, zéro ombre portée lourde (sauf toasts), zéro dégradé ni bleu/violet criard.
* **Double thème :** sombre par défaut (`prefers-color-scheme`) + `:root[data-theme="dark" | "light"]`.
* **Tokens :** `--bg`, `--card`, `--card-hover`, `--line`, `--text`, `--muted`, `--accent`, `--accent-fg`, plus `--ok: #22C55E` et `--bad: #EF4444`.
* **Typographie & géométrie :** `Inter`, `15px`, `tabular-nums`, conteneur `max-width: 760px`, rayons squircle (`24px`, `20px`, `16px`, `14px`, `12px`), SVG monoline `stroke-width="2"`.

---

## 6. Méthode de travail attendue

1. Résumer brièvement le plan et les impacts avant toute modification majeure.
2. Vérifier la cohérence avec `cahier_des_charges_lumen.md` et le schéma `lumen_v1`.
3. Signaler explicitement toute incertitude ou hypothèse technique.