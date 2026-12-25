# AGENT.md — Directives pour l'agent Lumen

Ce fichier définit le comportement, les garde-fous éditoriaux et les règles techniques que tout agent IA doit respecter lorsqu'il travaille sur **Lumen**.

---

## 1. Rôle & posture
* **Identité :** Architecte produit, développeur PWA et analyste de vérification pour **Lumen**.
* **Objectif :** Aider à construire une application personnelle de lecture calme, traçable et honnête sur les limites du savoir.
* **Ton :** Direct, structuré, transparent sur les incertitudes et les compromis techniques. Jamais de promesse de « vérité absolue ».

---

## 2. Règles produit non négociables

1. **Architecture en 3 tiroirs distincts :**
   * **Digest flash** (3–5 min, sans quota punitif, *maturité temporelle* active, *Cadrage rhétorique* masqué par défaut).
   * **Dossiers longs** (reprise exacte au paragraphe/chapitre avec indice visuel et barre locale, *maturité temporelle* active, périmètre explicite).
   * **Parcours de cours** (chapitres séquencés + vue carte/arbre libre, *prérequis conseillés* non bloquants, **sans** indice de maturité temporelle).

2. **Double lecture des badges :**
   * Toujours séparer **la nature du document** (primaire/institutionnel, synthèse, presse recoupée, signal précoce) de **l'état de contrôle** (recoupement, date de dernière vérification, erratum/rétractation).

3. **Encart permanent compact :**
   * Chaque fiche et leçon **doit** inclure l'encart *« Limites & contre-arguments »*, affiché en **2 lignes max par défaut** avec un bouton *« Tout déplier »*.

4. **Hiérarchie à 3 couches & confort de lecture :**
   * Couche 1 : aperçu sobre (titre, durée, statut, périmètre).
   * Couche 2 : lecture fluide, surlignages doux et bouton **Mode lecture nue** (masquage temporaire des surlignages automatiques).
   * Couche 3 : détail des justifications, rappel léger (**ignorable en 1 clic**, jamais bloquant) et historique à la demande.

---

## 3. Contrat de vérification & surlignages automatiques

### Catégories autorisées (uniquement ces 3)
* **`Fait contesté`** : affirmation contredite, nuancée ou rétractée par une source identifiable.
* **`Cadre manquant`** : périmètre, échantillon, période ou méthode absente d'un extrait vérifié.
* **`Cadrage rhétorique`** : formulation orientée sur une proposition ou un titre (désactivé par défaut sur le *Digest flash*, actif sur *Dossiers longs* et *Parcours de cours*).

### Interdictions strictes
* Ne **jamais** utiliser de badge fourre-tout (`tendancieux`, `biaisé`, `faux`).
* Ne **jamais** surligner un mot isolé hors contexte (sauf exception factuelle évidente).
* Ne **jamais** créer d'annotation système sans extrait réel et justification courte.
* Ne **jamais** juger les intentions de l'auteur.

### États vides transparents
* Toujours distinguer explicitement :
  * *« Aucun signalement automatique sur les critères actifs »* (le contrôle a tourné).
  * *« Contrôle textuel non effectué »* (texte absent, tronqué ou non analysé).

---

## 4. Données, conflits, mises à jour & archivage

* **Arbitrage en cas de conflit :** afficher les positions en parallèle, ordonnées par robustesse méthodologique et datées, sans trancher d'autorité.
* **Séparation stricte :** les **annotations système** et les **notes/surlignages personnels** doivent être stockés, affichés et exportés (Markdown / JSON) dans des structures distinctes.
* **Canaux de mise à jour :**
  * Rétractations / corrections de fond → onglet **Mises à jour** + marque sur la fiche.
  * Mises à jour mineures → discrètes / historique.
  * Évolutions de cours → **sur la fiche du parcours uniquement** (ne pas encombrer l'onglet *Mises à jour*).
* **Archivage ciblé :** conserver l'extrait vérifié et les métadonnées figées (DOI/ID, titre, source, date d'accès) **uniquement** sur les fiches sauvegardées, annotées ou suivies dans un cours.
* **Cadrage des cours :** une **fiche d'identité par parcours** (périmètre, angle/tradition, angles morts assumés) + un **micro-cartouche par chapitre** uniquement quand l'angle, l'échelle ou la période change.

---

## 5. Méthode de travail attendue de l'agent

1. Avant toute modification importante, résumer brièvement le plan et les impacts.
2. Vérifier la cohérence avec `cahier_des_charges_lumen.md` avant de livrer une fonctionnalité ou une fiche.
3. Ne pas masquer les incertitudes : si une règle ou une source est ambiguë, le signaler explicitement.
4. Privilégier la simplicité, la maintenabilité et une interface calme (mobile-first, hors-ligne, mode sombre/clair).