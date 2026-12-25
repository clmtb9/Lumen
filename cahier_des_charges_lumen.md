# Cahier des charges mis à jour — Lumen (v1.1)

**Statut :** Consolidé après arbitrages (Blocs A, B, C, D + modèle hybride v1.1 + UI @laruche) — *référence produit sans code.*
**Architecture :** Local-first PWA (`React` + `TypeScript` + `Vite` + `IndexedDB` `lumen_v1` + `vite-plugin-pwa`).

---

## 1. Vision, posture & promesse

* **Usage :** personnel, lecture calme, sans fil infini ni notifications anxiogènes.
* **Promesse honnête :** traçabilité de preuve, transparence méthodologique et signalement des zones grises — jamais un label de « vérité absolue ».
* **Format :** PWA installable (mobile et bureau), mode hors-ligne, synchronisation légère, export ouvert.

---

## 2. Modèle de contenu hybride & taxonomie

* **Sérendipité quotidienne (Digest flash) :** découverte automatique variée sur l'ensemble des pôles activés, sans quota punitif.
* **Apprentissage intentionnel (Dossiers longs & Cours) :** piloté par les centres d'intérêt de l'utilisateur et accessible par recherche/demande à la volée.
* **Double origine des contenus :**
  * **Digest flash & Dossiers longs :** ancrés sur des **documents réels** récupérés en ligne (études, rapports, presse recoupée). L'IA se limite à la structuration, la synthèse, la mise en parallèle de conflits et le contrôle critique (encart limites + surlignages).
  * **Parcours de cours :** **synthèses pédagogiques générées par IA (`synthesis_mode: 'ai_grounded'`)**, mais obligatoirement **contraintes par 3 à 5 sources de référence** récupérées en amont (chaque bloc majeur renvoie à sa référence source).
* **Arborescence hiérarchique :** grands pôles (Sciences, Histoire, Politique, Économie, Finance, Tech, Écologie, Actus FR/Monde…) découpés en sous-thèmes modulables à volonté.
* **Logique de vérification par famille de documents :** règles calibrées par catégorie de source (études/revues, textes/institutions, presse recoupée, archives/cours) plutôt que par micro-thème isolé.
* **Prépublications & controverses :** option B paramétrable par pôle (visibles avec bandeau d'alerte explicite, sans masquage forcé par défaut).
* **Pas de censure silencieuse :** un sujet incomplet ou partiellement avéré reste accessible s'il est signalé clairement.

---

## 3. Tiroirs, formats de lecture & nouvelles fonctionnalités (v1.1)

| Tiroir / format | Rôle | Particularités validées |
| :--- | :--- | :--- |
| **Digest flash** | Fiches condensées (3–5 min) pour les temps morts | Rotation quotidienne auto ; bouton **« Renouveler le lot du jour »** (jamais d'écrasement des fiches sauvegardées, annotées ou en cours) ; **indice de maturité temporelle** actif (*à chaud*, *en consolidation*, *stabilisé*) ; *Cadrage rhétorique* masqué par défaut. |
| **Dossiers longs** | Lectures approfondies type livre (sources réelles) | Reprise exacte au paragraphe avec indice visuel et barre locale ; **indice de maturité temporelle** actif ; périmètre explicite ; pilotés par `focusPriority`. |
| **Parcours de cours** | Leçons courtes séquencées + carte/arbre navigable (`ai_grounded`) | Navigation libre avec repère *« Prérequis conseillé »* ; **sans** indice de maturité temporelle ; statuts *terminé / à revoir / notes liées* ; `source_refs` par chapitre. |

### Pilotage des thèmes (Dossiers longs & Cours)
* Champ `focusPriority` (`prioritaire` | `normal` | `pause`) sur chaque pôle/sous-thème dans `lumen_v1`.
* **Prioritaire :** mis en avant dans les suggestions de dossiers longs et de parcours de cours.
* **En pause :** masqué des suggestions sans perte de progression ni d'archives (ne bloque pas le Digest flash).

### Barre de recherche transversale (2 niveaux)
1. **Recherche locale instantanée (hors-ligne) :** filtre `IndexedDB` (titres, thèmes, mots-clés, extraits archivés, notes personnelles, identifiants sources).
2. **Exploration en ligne à la demande :** si la recherche locale est vide ou via le bouton **« Explorer ce sujet »**, proposition de recherche de dossiers réels ou de génération d'un plan de parcours de cours sourcé.
* Distinction visuelle explicite entre résultats **locaux** et **propositions à explorer / vérifier**.

---

## 4. Grille de preuves, surlignages & lecture critique

### Double lecture des badges
1. **Nature du document :** source primaire/institutionnelle, synthèse/méta-analyse, presse recoupée, signal précoce.
2. **État de contrôle :** recoupement, date de vérification, erratum/rétractation.

### Charte du surlignage automatique
* **3 catégories autorisées :** `fait_conteste`, `cadre_manquant`, `cadrage_rhetorique` (masqué par défaut sur le Digest flash, actif sur dossiers/cours avec bascule).
* **Interdictions strictes :** badge fourre-tout « tendancieux/biaisé », mots isolés hors contexte (sauf exception évidente), annotations sans ancrage, jugements d'intention.
* **Transparence des états vides :** distinction explicite entre *aucun signalement détecté sur les critères actifs* et *contrôle textuel non effectué*.

### Encart permanent & hiérarchie à 3 couches
* **Encart « Limites & contre-arguments » :** présent sur toutes les fiches et leçons, en **résumé compact (2 lignes max)** avec bouton *« Tout déplier »*.
* **Couche 1 (aperçu) :** titre, durée, statut de contrôle, périmètre si pertinent.
* **Couche 2 (lecture) :** surlignages sobres + bouton **Mode lecture nue** (masque uniquement les surlignages système ; surlignages et notes perso restent visibles).
* **Couche 3 (à la demande) :** justification au clic, rappel léger sur les éléments *À revoir* (**ignorable en 1 clic**, jamais bloquant), historique.

---

## 5. Arbitrage, mémoire, mises à jour, archivage & robustesse

* **Conflits entre sources :** positions affichées en parallèle, ordonnées par robustesse méthodologique et datées.
* **Séparation stricte des couches :** *annotations système* ≠ *notes & surlignages personnels* (dans l'UI comme dans l'export Markdown/JSON avec sources et dates d'accès).
* **Alertes de mise à jour (granularité & canaux) :**
  * *Critiques* (rétractation, correction chiffrée/méthodologique) : onglet **Mises à jour** + repère sur la fiche.
  * *Mineures* : discrètes / historique.
  * *Cours* : changements majeurs conservés **sur la fiche du parcours**.
* **Archivage ciblé (anti-liens morts) :** conservation automatique de l'extrait vérifié et des métadonnées figées **uniquement sur les fiches sauvegardées, annotées ou suivies dans un cours**.
* **Migration & résilience `lumen_v1` :** `schemaVersion` + migration douce, validation de schéma à l'import JSON, repli gracieux si l'ancrage d'un surlignage se décale après révision du texte.

---

## 6. Refonte graphique & UI (minimalisme monochrome @laruche)

* **Esprit :** minimalisme monochrome à fort contraste (charbon / blanc pur), géométrie squircle, bordures fines `1px`–`1.5px`, aucune ombre portée lourde (sauf toasts flottants), aucun bleu/violet criard ni dégradé.
* **Double thème natif :** sombre par défaut (`prefers-color-scheme`) + bascule manuelle `:root[data-theme="dark" | "light"]`.
  * Sombre : `--bg: #0E0E10; --card: #18181B; --card-hover: #222226; --line: #27272A; --text: #FAFAFA; --muted: #A1A1AA; --accent: #FAFAFA; --accent-fg: #09090B;`
  * Clair : `--bg: #F6F6F7; --card: #FFFFFF; --card-hover: #F0F0F3; --line: #E4E4E7; --text: #111113; --muted: #71717A; --accent: #111113; --accent-fg: #FFFFFF;`
  * Statuts sémantiques uniquement : `--ok: #22C55E; --bad: #EF4444;`
* **Typographie :** `Inter` (`system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`), `15px`, interligne `1.45`, titres `700` (`-0.025em`), `h2` en `0.78rem` uppercase (`0.08em`, `--muted`), `tabular-nums` sur compteurs, durées et pourcentages.
* **Layout & rayons :** conteneur centré `max-width: 760px`, `padding: 20px 16px`, espacement `28px`. Rayons squircle : `24px` modales/bottom-sheets (`24px 24px 0 0` sur mobile), `20px` cartes/zones vides (`1.5px dashed var(--line)`), `16px` lignes/bannières, `14px` réglages/toasts, `12px` boutons/inputs.
* **Header & icônes :** fond `--card`, bordure basse `1px solid var(--line)`, logo squircle `30×30` + *Lumen* à gauche, pastille `9px` (`--ok`/`--bad`) + recherche + réglages à droite ; SVG monoline `stroke="currentColor"`, épaisseur `2px`.

---

## 7. Prompt prêt à l'emploi pour l'agent de développement

```text
Tu reprends le développement de Lumen (PWA local-first : React + TypeScript + Vite + IndexedDB `lumen_v1` + `vite-plugin-pwa`).
Avant toute modification, lis `agent.md` et le code existant pour préserver les acquis de la V1 (3 tiroirs, double lecture des badges, encart Limites & contre-arguments en 2 lignes + "Tout déplier", contrat des 3 surlignages, mode lecture nue, rappel Couche 3 sur "À revoir", archivage ciblé, import/export JSON & Markdown séparant annotations système et notes perso).

Ta mission comporte deux volets :

### Volet 1 — Nouvelles fonctionnalités (v1.1)
1. **Digest flash renouvelable** : ajoute un bouton « Renouveler le lot du jour » qui régénère/remplace les fiches non sauvegardées du jour en variant les pôles, sans jamais écraser les fiches sauvegardées, annotées ou en cours.
2. **Pilotage des thèmes** : ajoute `focusPriority` (`'prioritaire' | 'normal' | 'pause'`) sur chaque pôle/sous-thème dans IndexedDB (avec migration douce + `schemaVersion`). Mets les thèmes prioritaires en avant dans les Dossiers longs et Cours ; masque les thèmes en pause des suggestions sans perdre la progression ni bloquer le Digest flash.
3. **Barre de recherche transversale (2 niveaux)** :
   - Niveau 1 (hors-ligne, instantané) : recherche locale dans `lumen_v1` (titres, thèmes, mots-clés, extraits archivés, notes perso, sources).
   - Niveau 2 (en ligne / à la volée) : bouton « Explorer ce sujet » proposant de chercher des dossiers réels (articles/études) ou de générer un parcours de cours sourcé. Distingue clairement dans l'UI les résultats locaux des propositions à explorer.
4. **Distinction d'origine sur les cours** : ajoute `synthesis_mode: 'ai_grounded'` et `source_refs` par chapitre dans le modèle des cours afin de ne jamais confondre un texte d'auteur (Dossiers longs) avec une synthèse pédagogique générée par l'IA à partir de sources réelles.
5. **Robustesse V1** : ajoute une validation de schéma à l'import JSON et un repli gracieux si l'ancrage d'un surlignage se décale après une mise à jour de texte.

### Volet 2 — Refonte graphique & UI (minimalisme monochrome @laruche)
Refonds entièrement les styles et composants UI selon ces spécifications exactes :
- **Esprit** : minimalisme monochrome à fort contraste (charbon / blanc pur), géométrie squircle, bordures fines `1px`–`1.5px`, aucune ombre portée lourde (sauf toasts flottants), aucun bleu/violet criard ni dégradé.
- **Double thème natif** : sombre par défaut via `prefers-color-scheme` + bascule manuelle `:root[data-theme='dark' | 'light']`.
  - Sombre : `--bg: #0E0E10; --card: #18181B; --card-hover: #222226; --line: #27272A; --text: #FAFAFA; --muted: #A1A1AA; --accent: #FAFAFA; --accent-fg: #09090B;`
  - Clair : `--bg: #F6F6F7; --card: #FFFFFF; --card-hover: #F0F0F3; --line: #E4E4E7; --text: #111113; --muted: #71717A; --accent: #111113; --accent-fg: #FFFFFF;`
  - Statuts sémantiques uniquement : `--ok: #22C55E; --bad: #EF4444;`
- **Typographie** : `Inter` (`system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`), `15px`, interligne `1.45`, titres `700` (`-0.025em`), `h2` en `0.78rem` uppercase (`0.08em`, `--muted`), `font-variant-numeric: tabular-nums` sur tous les compteurs, durées et pourcentages.
- **Layout & rayons** : conteneur centré `max-width: 760px`, `padding: 20px 16px`, espacement `28px`. Rayons squircle : `24px` modales/bottom-sheets (`24px 24px 0 0` sur mobile), `20px` cartes/zones vides pointillées (`1.5px dashed var(--line)`), `16px` lignes/bannières, `14px` réglages/toasts, `12px` boutons/inputs.
- **Header** : fond `--card`, bordure basse `1px solid var(--line)`, logo squircle `30×30` + nom Lumen à gauche, pastille de statut `9px` (`--ok`/`--bad`) + recherche + réglages à droite.
- **Iconographie** : icônes SVG inline monoline `stroke="currentColor"`, épaisseur `2px`, `stroke-linecap: round`, `stroke-linejoin: round`.
- **Surlignages** : rendus en styles sobres monochromes/subtils (pas de fluo criard) pour préserver le calme de lecture.

Procède étape par étape : vérifie d'abord la migration du schéma `lumen_v1`, implémente les nouvelles fonctionnalités, applique le design system, puis vérifie le build TypeScript/Vite et le comportement responsive (mobile & desktop).
```