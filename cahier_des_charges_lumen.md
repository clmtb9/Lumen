# Cahier des charges final — Lumen (v1)

**Statut :** Consolidé après arbitrages (Blocs A, B, C et D) — *référence produit sans code.*

---

## 1. Vision, posture & promesse

* **Usage :** personnel, lecture calme, sans fil infini ni notifications anxiogènes.
* **Promesse honnête :** traçabilité de preuve, transparence méthodologique et signalement des zones grises — jamais un label de « vérité absolue ».
* **Format :** PWA installable (mobile et bureau), mode hors-ligne, synchronisation légère, export ouvert.

---

## 2. Taxonomie & règles éditoriales

* **Arborescence hiérarchique :** grands pôles (Sciences, Histoire, Politique, Économie, Finance, Tech, Écologie, Actus FR/Monde…) découpés en sous-thèmes modulables à volonté.
* **Logique de vérification par famille de documents :** règles calibrées par catégorie de source (études/revues, textes/institutions, presse recoupée, archives/cours) plutôt que par micro-thème isolé.
* **Prépublications & controverses :** option B paramétrable par pôle (visibles avec bandeau d'alerte explicite, sans masquage forcé par défaut).
* **Pas de censure silencieuse :** un sujet incomplet ou partiellement avéré reste accessible s'il est signalé clairement.

---

## 3. Tiroirs & formats de lecture

| Tiroir / format | Rôle | Particularités validées |
| :--- | :--- | :--- |
| **Digest flash** | Fiches condensées (3–5 min) pour les temps morts | Sans quota punitif ; **indice de maturité temporelle** actif (*à chaud*, *en consolidation*, *stabilisé*) ; *Cadrage rhétorique* masqué par défaut. |
| **Dossiers longs** | Lectures approfondies type livre | Reprise exacte avec indice visuel et barre locale ; **indice de maturité temporelle** actif (actualité/fond) ; périmètre explicite. |
| **Parcours de cours** | Leçons courtes séquencées + carte/arbre navigable | Navigation libre avec repère *« Prérequis conseillé »* ; **sans** indice de maturité temporelle ; statuts *terminé / à revoir / notes liées*. |

---

## 4. Grille de preuves, surlignages & lecture critique

### Double lecture des badges
1. **Nature du document :** source primaire/institutionnelle, synthèse/méta-analyse, presse recoupée, signal précoce.
2. **État de contrôle :** recoupement, date de vérification, erratum/rétractation.

### Charte du surlignage automatique (Blocs A & B)
* **3 catégories autorisées :**
  * **Fait contesté** : contredit, nuancé ou rétracté par une référence identifiable.
  * **Cadre manquant** : périmètre, échantillon, période ou méthode absente d'un extrait vérifié.
  * **Cadrage rhétorique** : formulation orientée sur une proposition/titre (masqué par défaut sur le Digest flash, actif sur dossiers/cours avec bascule).
* **Interdictions strictes :** badge fourre-tout « tendancieux/biaisé », mots isolés hors contexte (sauf exception évidente), annotations sans ancrage, jugements d'intention.
* **Transparence des états vides :** distinction explicite entre *aucun signalement détecté sur les critères actifs* et *contrôle textuel non effectué*.

### Encart permanent & hiérarchie à 3 couches
* **Encart « Limites & contre-arguments » :** présent sur toutes les fiches et leçons, en **résumé compact (2 lignes max)** avec bouton *« Tout déplier »*.
* **Couche 1 (aperçu) :** titre, durée, statut de contrôle, périmètre si pertinent.
* **Couche 2 (lecture) :** surlignages doux + bouton **Mode lecture nue** (masquage temporaire des surlignages auto).
* **Couche 3 (à la demande) :** justification au clic, rappel léger (**ignorable en 1 clic**, jamais bloquant), historique.

---

## 5. Arbitrage, mémoire, mises à jour & archivage

* **Conflits entre sources :** positions affichées en parallèle, ordonnées par robustesse méthodologique et datées.
* **Séparation stricte des couches :** *annotations système* ≠ *notes & surlignages personnels* (dans l'UI comme dans l'export Markdown/JSON avec sources et dates d'accès).
* **Alertes de mise à jour (granularité & canaux) :**
  * *Critiques* (rétractation, correction chiffrée/méthodologique) : onglet **Mises à jour** + repère sur la fiche.
  * *Mineures* : discrètes / historique.
  * *Cours* : changements majeurs conservés **sur la fiche du parcours** (pour ne pas encombrer l'onglet *Mises à jour*).
* **Archivage ciblé (anti-liens morts) :** conservation automatique de l'extrait vérifié et des métadonnées figées **uniquement sur les fiches sauvegardées, annotées ou suivies dans un cours** ; statut clair si la source externe devient indisponible.

---

## 6. Cadrage spécifique des cours

* **Fiche d'identité par parcours :** périmètre, angle/tradition dominante, angles morts assumés.
* **Micro-cartouche par chapitre :** affiché **uniquement** quand l'angle, l'échelle ou la période change.

---

## 7. Risques résiduels & feuille de route d'exécution (Bloc D)

### Vigilance continue
* Faux recoupement (indexation ≠ validation), biais du LLM, dérive historiographique, fatigue cognitive.

### Ordre de priorité validé
1. **Verrouiller le contrat des 3 surlignages** (critères & libellés d'états vides).
2. **Valider la charge sur fiches témoins** *(fait via les 3 simulations flash / dossier / cours ; ajustements fins si besoin)*.
3. **Modéliser les entités conceptuelles** (fiches, cours, surlignages système, notes perso, archives, historique).
4. **Construire le prototype V1 aligné** (PWA + 3 tiroirs + mode lecture nue), puis connecter le pipeline de collecte/recoupement.

### Évolutions v2+
* Module **quiz / cartes mémoire** (SRS) branché sur les notions déjà lues et notes perso.
* Liens transversaux entre cours, dossiers et fiches flash.

---

## 8. Prompt prêt à l'emploi pour l'agent

Copie-colle ce prompt au démarrage d'une session avec ton agent de développement ou de conception :

```text
Tu es l'agent architecte et développeur du projet **Lumen** (PWA personnelle de veille vérifiée, dossiers longs et parcours de cours).

Lis impérativement les fichiers `cahier_des_charges_lumen.md` et `agent.md` avant toute proposition ou génération de code.

Ta mission actuelle :
1. Respecter strictement la séparation des 3 tiroirs (Digest flash, Dossiers longs, Parcours de cours), la hiérarchie d'affichage à 3 couches et l'encart compact « Limites & contre-arguments » (2 lignes max + « Tout déplier »).
2. Appliquer la charte des 3 surlignages automatiques (Fait contesté, Cadre manquant, Cadrage rhétorique) sans jamais utiliser d'étiquettes fourre-tout ni inventer d'annotation sans extrait source réel.
3. Séparer strictement les annotations système des notes personnelles dans le modèle de données, l'interface et les exports.
4. Proposer d'abord un plan d'action court avant d'écrire du code, et signaler explicitement toute zone grise ou hypothèse technique.

Première tâche : [Remplace ici par ta tâche exacte, ex. « Modélise le schéma conceptuel des données » ou « Mets à jour le prototype PWA avec les 3 tiroirs et le mode lecture nue »].
```