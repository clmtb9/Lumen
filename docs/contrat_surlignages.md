# Contrat des surlignages automatiques — Lumen (v1)

**Statut :** Verrouillé (étape 1 de la feuille de route — Bloc D).  
**Références :** [`AGENT.md`](../AGENT.md) et [`cahier_des_charges_lumen.md`](../cahier_des_charges_lumen.md).

Ce document définit le contrat normatif applicable à toute annotation système (`SystemAnnotation`) produite par un pipeline de vérification ou d'assistance éditoriale dans **Lumen**. Il s'applique de manière identique à l'interface, au stockage local, aux exports ouverts et à la validation automatisée ([`scripts/validate_model.py`](../scripts/validate_model.py)).

---

## 1. Enum fermé des 3 catégories autorisées

Aucune autre catégorie de surlignage automatique n'est autorisée en v1.

```json
["fait_conteste", "cadre_manquant", "cadrage_rhetorique"]
```

### 1.1 `fait_conteste` — *Fait contesté*

- **Définition opérationnelle :** affirmation factuelle contredite, nuancée de manière substantielle ou rétractée par une ou plusieurs sources identifiables.
- **Critères d'inclusion :**
  - L'extrait énonce une proposition vérifiable (chiffre, date, relation causale affirmée, citation attribuée, statut juridique ou scientifique).
  - Une référence précise et datée contredit, corrige, nuance fortement ou rétracte cette proposition.
- **Critères d'exclusion :**
  - Simple divergence d'opinion, de priorité politique ou d'interprétation sans contradiction factuelle.
  - Absence de source contradictoire identifiable (ne jamais deviner ni supposer une contradiction).
  - Rumeur ou source non vérifiable.
- **Champs spécifiques obligatoires :**
  - `supporting_source_ids` : tableau non vide d'identifiants pointant vers des entrées `SourceRef` existantes.
- **Exemples :**
  - **Conforme :** `exact_quote` = *« La baisse de consommation électrique nationale a atteint 18 % en 2024 »*, `short_justification` = *« Le bilan annuel RTE 2024 rapporte une variation nettement inférieure, corrigée des aléas climatiques. »*, `supporting_source_ids` = `["src-rte-2024"]`.
  - **Rejeté :** `exact_quote` = *« Cette réforme est mauvaise pour la société »*, `short_justification` = *« Affirmation fausse selon plusieurs observateurs. »* (jugement normatif + libellé interdit `faux` + aucune source identifiable).

### 1.2 `cadre_manquant` — *Cadre manquant*

- **Définition opérationnelle :** périmètre, échantillon, période ou méthode absente d'un extrait vérifié, alors que l'omission modifie la portée de la lecture.
- **Critères d'inclusion :**
  - L'extrait présente un résultat chiffré, une comparaison, une généralisation ou une conclusion empirique.
  - Au moins une dimension contextuelle parmi `perimetre`, `echantillon`, `periode`, `methode` fait défaut dans l'extrait vérifié.
- **Critères d'exclusion :**
  - Remarque purement rédactionnelle sans impact sur l'interprétation de la preuve.
  - Critique de la qualité d'une étude déjà complète (cela relève de l'encart *« Limites & contre-arguments »* si la limite est documentée).
  - Intention prêtée à l'auteur (ex. « omet volontairement de préciser »).
- **Champs spécifiques obligatoires :**
  - `missing_dimensions` : tableau non vide, sans doublon, inclus dans `["perimetre", "echantillon", "periode", "methode"]`.
- **Exemples :**
  - **Conforme :** `exact_quote` = *« Le dispositif réduit le temps d'attente de 32 % dans les services pilotes. »*, `missing_dimensions` = `["echantillon", "periode"]`, `short_justification` = *« L'extrait ne précise ni le nombre d'établissements inclus ni la durée de mesure de l'expérimentation. »*.
  - **Rejeté :** `exact_quote` = *« Le rapport mentionne aussi d'autres pistes. »*, `short_justification` = *« L'auteur cache délibérément les chiffres. »* (jugement d'intention + aucune dimension contextuelle objectivable).

### 1.3 `cadrage_rhetorique` — *Cadrage rhétorique*

- **Définition opérationnelle :** formulation orientée sur une proposition ou un titre, caractérisée par un procédé observable dans le texte, sans juger l'intention de l'auteur.
- **Critères d'inclusion :**
  - Formulation lexicale ou syntaxique observable qui amplifie, dramatise, simplifie ou oriente la lecture d'un fait (ex. superlatif non mesuré, métaphore guerrière, généralisation abusive, fausse dichotomie, titre plus affirmatif que le corps du texte).
- **Critères d'exclusion :**
  - Qualificatif global sur l'ensemble d'un article ou sur un média.
  - Désaccord idéologique ou lexical banal.
  - Formulation ironique ou polysémique hors contexte où le procédé ne peut pas être décrit factuellement.
- **Champs spécifiques obligatoires :**
  - `rhetorical_pattern` : chaîne courte non vide décrivant le procédé textuel observable (ex. `superlatif_non_quantifie`, `titre_plus_affirmatif_que_le_texte`, `metaphore_dramatisante`, `generalisation_large`).
- **Exemples :**
  - **Conforme :** `exact_quote` = *« Un effondrement brutal et historique de la production industrielle s'annonce inévitable. »*, `rhetorical_pattern` = `"superlatif_et_certitude_prospectifs"`, `short_justification` = *« Les qualificatifs "effondrement brutal et historique" et "inévitable" dépassent une formulation descriptive d'une prévision. »*.
  - **Rejeté :** `exact_quote` = *« Un texte tendancieux et biaisé sur la transition énergétique. »* (badge fourre-tout interdit + absence d'extrait source réel et de procédé observable).

---

## 2. Interdictions strictes

1. **Aucun badge ou libellé fourre-tout.** Sont strictement interdits dans `category`, `label`, `short_justification`, `rhetorical_pattern` et `exception_rationale` (ainsi que dans l'interface) les termes de disqualification globale : `tendancieux`, `biaisé` / `biaise`, `faux` / `fausse`, `propagande`, `manipulateur` / `manipulatrice`, `désinformation` / `desinformation`.
2. **Pas de mot isolé hors contexte.** Un `exact_quote` doit comporter au moins 2 mots (séparés par un espace), **sauf** exception factuelle évidente (ex. chiffre, pourcentage, date, unité ou entité factuellement erronée/contredite). Cette exception exige explicitement :
   - `is_isolated_word_exception: true`
   - `exception_rationale` : justification factuelle non vide expliquant pourquoi l'ancrage isolé suffit.
3. **Ancrage exact obligatoire.** Aucune `SystemAnnotation` ne peut exister sans extrait réel ancré dans un paragraphe adressable du document :
   - `paragraph_id` existant dans l'item cible (`DigestFlash`, `LongDossier` ou `CourseLesson`).
   - `start_offset` et `end_offset` entiers (`0 <= start_offset < end_offset`).
   - Égalité stricte (indices de caractères Unicode) : `paragraph.text[start_offset:end_offset] == exact_quote`.
4. **Justification courte obligatoire.** `short_justification` doit être non vide et ne pas dépasser **280 caractères**.
5. **Aucun jugement d'intention.** La justification décrit ce que le texte contient, ce qui lui manque ou ce qui le contredit ; jamais ce que l'auteur « cherche à faire », « veut cacher » ou « manipule ».
6. **Séparation stricte avec la couche personnelle.** Une `SystemAnnotation` est en lecture seule côté lecteur et ne partage ni collection, ni identifiant, ni export avec `PersonalHighlight` ou `PersonalNote`.

---

## 3. Visibilité par tiroir & Mode lecture nue

| Tiroir | `fait_conteste` | `cadre_manquant` | `cadrage_rhetorique` |
| :--- | :--- | :--- | :--- |
| **`digest_flash`** | Actif par défaut | Actif par défaut | **Masqué par défaut** (bascule utilisateur possible) |
| **`dossier_long`** | Actif par défaut | Actif par défaut | Actif par défaut (bascule utilisateur possible) |
| **`parcours_cours`** | Actif par défaut | Actif par défaut | Actif par défaut (bascule utilisateur possible) |

### Mode lecture nue (Couche 2)

- Action en 1 clic accessible pendant la lecture dans les 3 tiroirs.
- Masque **temporairement** tous les surlignages automatiques (`SystemAnnotation`) afin de permettre une lecture fluide et non interrompue.
- Ne supprime ni ne modifie aucune donnée vérifiée.
- **Arbitrage ouvert (à confirmer avant la PWA V1) :** par défaut, ce contrat recommande que le *Mode lecture nue* masque **uniquement** les surlignages système tout en conservant visibles les surlignages et notes personnels de l'utilisateur. L'option d'une bascule séparée pour masquer aussi la couche personnelle reste ouverte.

---

## 4. États vides transparents (libellés verrouillés)

Lumen distingue explicitement l'absence de signalement après contrôle de l'absence de contrôle. Ces deux libellés sont **verrouillés mot pour mot** :

| Condition technique | Libellé exact à afficher | Détail / complément attendu |
| :--- | :--- | :--- |
| `verification_state.textual_check_status == "effectue"` **et** 0 `SystemAnnotation` visible sur les critères actifs | **« Aucun signalement automatique sur les critères actifs »** | Si des annotations existent sur une catégorie actuellement masquée (ex. `cadrage_rhetorique` masqué par défaut sur un *Digest flash*), afficher une mention discrète indiquant la catégorie et le nombre d'éléments masqués, avec bascule à la demande. |
| `verification_state.textual_check_status == "non_effectue"` | **« Contrôle textuel non effectué »** | Accompagné du motif structuré `unchecked_reason` ∈ `{texte_absent, texte_tronque, format_non_analysable, analyse_non_lancee}`. Aucune `SystemAnnotation` ne doit être attachée à cet item. |

---

## 5. Règles de validation automatisables

Les règles suivantes sont vérifiées automatiquement par [`scripts/validate_model.py`](../scripts/validate_model.py) :

1. `category` appartient à `["fait_conteste", "cadre_manquant", "cadrage_rhetorique"]`.
2. Absence de tout mot fourre-tout interdit dans les champs textuels de l'annotation (comparaison insensible à la casse et aux accents, sur frontières de mots).
3. `target_drawer` et `target_id` pointent vers un contenu existant (`DigestFlash`, `LongDossier` ou `CourseLesson`).
4. `paragraph_id` existe dans le contenu cible et `paragraph.text[start_offset:end_offset] == exact_quote`.
5. Si `exact_quote` contient un seul mot (sans séparateur d'espace), `is_isolated_word_exception` vaut `true` et `exception_rationale` est non vide.
6. `short_justification` est non vide et `len(short_justification) <= 280`.
7. Présence des champs spécifiques par catégorie :
   - `fait_conteste` → `supporting_source_ids` non vide, chaque ID existe dans `sources`.
   - `cadre_manquant` → `missing_dimensions` non vide, sans doublon, inclus dans l'enum autorisé.
   - `cadrage_rhetorique` → `rhetorical_pattern` non vide.
8. Si `verification_state.textual_check_status == "non_effectue"`, l'item doit avoir un `unchecked_reason` renseigné et **0** `SystemAnnotation` associée.
9. Aucun identifiant de `SystemAnnotation` ne collide avec `PersonalHighlight` ou `PersonalNote`.
