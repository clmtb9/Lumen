# Modèle conceptuel des données — Lumen (v1)

**Statut :** Consolidé pour validation (étape 3 de la feuille de route — Bloc D).  
**Références :** [`AGENT.md`](../AGENT.md), [`cahier_des_charges_lumen.md`](../cahier_des_charges_lumen.md), [`docs/contrat_surlignages.md`](contrat_surlignages.md).  
**Implémentations associées :** [`schema/lumen.schema.json`](../schema/lumen.schema.json), [`schema/examples/sample_bundle.json`](../schema/examples/sample_bundle.json), [`scripts/validate_model.py`](../scripts/validate_model.py).

Ce modèle reste volontairement indépendant d'une stack technique (IndexedDB, SQLite, JSON local, etc.). Il formalise les entités, leurs relations, leurs invariants non négociables et la séparation stricte entre la **couche éditoriale & système** et la **couche personnelle utilisateur**.

---

## 1. Vue d'ensemble (diagramme ER)

```mermaid
erDiagram
    TOPIC ||--o{ TOPIC : parent_of
    TOPIC ||--o| POLE_PREFERENCE : configures
    TOPIC }o--o{ DIGEST_FLASH : tags
    TOPIC }o--o{ LONG_DOSSIER : tags
    TOPIC }o--o{ COURSE : tags

    COURSE ||--|{ COURSE_LESSON : contains
    COURSE_LESSON }o--o{ COURSE_LESSON : recommended_prerequisite

    DIGEST_FLASH ||--|{ CONTENT_PARAGRAPH : contains
    LONG_DOSSIER ||--|{ CONTENT_CHAPTER : structures
    CONTENT_CHAPTER ||--|{ CONTENT_PARAGRAPH : contains
    COURSE_LESSON ||--|{ CONTENT_PARAGRAPH : contains

    DIGEST_FLASH }o--o{ SOURCE_REF : cites
    LONG_DOSSIER }o--o{ SOURCE_REF : cites
    COURSE_LESSON }o--o{ SOURCE_REF : cites

    DIGEST_FLASH }o--o{ SOURCE_CONFLICT : references
    LONG_DOSSIER }o--o{ SOURCE_CONFLICT : references
    COURSE_LESSON }o--o{ SOURCE_CONFLICT : references
    SOURCE_CONFLICT }|--|| SOURCE_REF : position_source

    SOURCE_REF ||--o{ SYSTEM_ANNOTATION : supports_disputed_fact
    CONTENT_PARAGRAPH ||--o{ SYSTEM_ANNOTATION : anchors

    DIGEST_FLASH ||--o{ UPDATE_EVENT : updates
    LONG_DOSSIER ||--o{ UPDATE_EVENT : updates
    COURSE_LESSON ||--o{ UPDATE_EVENT : updates
    COURSE ||--o{ UPDATE_EVENT : course_evolution

    CONTENT_PARAGRAPH ||--o{ PERSONAL_HIGHLIGHT : anchors_user
    PERSONAL_HIGHLIGHT ||--o{ PERSONAL_NOTE : attaches
    USER_ITEM_STATE }o--|| DIGEST_FLASH : tracks_optional
    USER_ITEM_STATE }o--|| LONG_DOSSIER : tracks_optional
    USER_ITEM_STATE }o--|| COURSE_LESSON : tracks_optional
    USER_COURSE_ENROLLMENT }o--|| COURSE : follows
    SOURCE_REF ||--o{ SOURCE_SNAPSHOT : archives_targeted
```

### Principe de séparation en deux couches

| Couche | Entités | Mutabilité côté lecteur | Export |
| :--- | :--- | :--- | :--- |
| **Éditoriale & système** | `Topic`, `DigestFlash`, `LongDossier`, `Course`, `CourseLesson`, `SourceRef`, `SourceConflict`, `SystemAnnotation`, `UpdateEvent` | Lecture seule | Clé `system_annotations` dédiée |
| **Personnelle (utilisateur)** | `PolePreference`, `PersonalHighlight`, `PersonalNote`, `UserItemState`, `UserCourseEnrollment`, `SourceSnapshot` (déclenché par l'usage) | Lecture / écriture | Clé `personal_annotations` dédiée |

---

## 2. Entités transverses

### 2.1 Taxonomie & préférences par pôle

#### `Topic`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant stable unique (ex. `topic-sciences`). |
| `slug` | `string` | Oui | Identifiant lisible URL-safe unique. |
| `label` | `string` | Oui | Libellé affiché (ex. *Sciences*, *Écologie*, *Climat*). |
| `parent_id` | `string \| null` | Oui | `null` pour un grand pôle racine, sinon référence un `Topic.id`. |
| `is_pole` | `boolean` | Oui | `true` si et seulement si `parent_id` est `null`. |

#### `PolePreference`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `pole_id` | `string` | Oui | Référence un `Topic` avec `is_pole = true`. |
| `show_preprints_and_controversies` | `boolean` | Oui | Défaut **`true`** (Option B : visibles avec bandeau d'alerte explicite, pas de masquage forcé par défaut ni de censure silencieuse). |

### 2.2 Structure textuelle adressable

#### `ContentParagraph`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant stable unique dans le contenu (ex. `p-df1-01`). |
| `text` | `string` | Oui | Texte brut sur lequel sont calculés les offsets de caractères Unicode. |

#### `ContentChapter` (utilisé dans `LongDossier`)
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant stable unique dans le dossier. |
| `order` | `integer` | Oui | Ordre séquentiel croissant (`>= 1`). |
| `title` | `string` | Oui | Titre du chapitre. |
| `paragraphs` | `ContentParagraph[]` | Oui | Liste non vide de paragraphes adressables. |

### 2.3 Double lecture des badges (deux structures séparées)

La nature du document et son état de contrôle ne sont **jamais** fusionnés dans un badge unique.

#### `DocumentNatureBadge`
| Champ | Type | Obligatoire | Valeurs autorisées |
| :--- | :--- | :--- | :--- |
| `nature` | `enum` | Oui | `source_primaire_institutionnelle`, `synthese_meta_analyse`, `presse_recoupee`, `signal_precoce` |
| `document_family` | `enum` | Oui | `etude_revue`, `texte_institutionnel`, `presse_recoupee`, `archive_cours` |

#### `VerificationStateBadge`
| Champ | Type | Obligatoire | Valeurs / règle |
| :--- | :--- | :--- | :--- |
| `corroboration_status` | `enum` | Oui | `recoupe_multi_sources`, `source_unique_identifiee`, `en_cours_recoupement`, `indexe_non_recoupe` (**vigilance anti faux recoupement : indexation ≠ validation**) |
| `textual_check_status` | `enum` | Oui | `effectue`, `non_effectue` |
| `unchecked_reason` | `enum \| null` | Oui | `null` si `effectue` ; sinon obligatoire parmi `texte_absent`, `texte_tronque`, `format_non_analysable`, `analyse_non_lancee` |
| `last_verified_at` | `string (date-time) \| null` | Oui | Date ISO 8601 de dernière vérification humaine ou outillée. |
| `correction_status` | `enum` | Oui | `aucun`, `erratum`, `correction_majeure`, `retractation` |

### 2.4 Encart permanent « Limites & contre-arguments »

#### `LimitsBox` (obligatoire sur toute fiche et toute leçon)
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `compact_summary` | `string` | Oui | Résumé compact calibré pour **2 lignes max par défaut** (recommandation et plafond validé : `<= 180` caractères), couplé au bouton *« Tout déplier »*. |
| `items` | `LimitsItem[]` | Oui | Liste non vide d'éléments détaillés affichés au dépliage. |

#### `LimitsItem`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `kind` | `enum` | Oui | `limite_methodologique`, `contre_argument`, `zone_grise` |
| `summary` | `string` | Oui | Formulation factuelle et nuancée. |
| `source_ids` | `string[]` | Oui | Identifiants de `SourceRef` associés (peut être vide pour une zone grise méthodologique interne). |

---

## 3. Les 3 tiroirs distincts

Les tiroirs sont stockés dans des collections distinctes et portent un discriminant `drawer` explicite.

### 3.1 `DigestFlash` (`drawer = "digest_flash"`)

Fiches condensées (3–5 min) pour les temps morts, **sans quota punitif**. Le surlignage `cadrage_rhetorique` y est **masqué par défaut** (voir [`docs/contrat_surlignages.md`](contrat_surlignages.md)).

| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique. |
| `drawer` | `"digest_flash"` | Oui | Discriminant fixe. |
| `title` | `string` | Oui | Titre de la fiche. |
| `topic_ids` | `string[]` | Oui | Au moins 1 `Topic.id`. |
| `estimated_minutes` | `integer` | Oui | Entre `3` et `5`. |
| `temporal_maturity` | `enum` | **Oui** | `a_chaud`, `en_consolidation`, `stabilise`. |
| `is_preprint_or_controversy` | `boolean` | Oui | Active le bandeau d'alerte explicite (Option B). |
| `document_nature` | `DocumentNatureBadge` | Oui | Badge 1. |
| `verification_state` | `VerificationStateBadge` | Oui | Badge 2. |
| `limits_box` | `LimitsBox` | **Oui** | Encart permanent compact. |
| `paragraphs` | `ContentParagraph[]` | Oui | Corps de lecture adressable. |
| `source_ids` | `string[]` | Oui | Sources citées. |
| `conflict_ids` | `string[]` | Oui | Conflits de sources éventuels. |

### 3.2 `LongDossier` (`drawer = "dossier_long"`)

Lectures approfondies de type livre avec **reprise exacte au chapitre/paragraphe**, **périmètre explicite** et **indice de maturité temporelle actif**.

| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique. |
| `drawer` | `"dossier_long"` | Oui | Discriminant fixe. |
| `title` | `string` | Oui | Titre du dossier. |
| `topic_ids` | `string[]` | Oui | Au moins 1 `Topic.id`. |
| `estimated_minutes` | `integer` | Oui | `>= 10`. |
| `scope` | `string` | **Oui** | Périmètre explicite affiché en Couche 1 (ce que le dossier couvre et ce qu'il exclut). |
| `temporal_maturity` | `enum` | **Oui** | `a_chaud`, `en_consolidation`, `stabilise`. |
| `is_preprint_or_controversy` | `boolean` | Oui | Active le bandeau d'alerte explicite (Option B). |
| `document_nature` | `DocumentNatureBadge` | Oui | Badge 1. |
| `verification_state` | `VerificationStateBadge` | Oui | Badge 2. |
| `limits_box` | `LimitsBox` | **Oui** | Encart permanent compact. |
| `chapters` | `ContentChapter[]` | Oui | Chapitres ordonnés contenant des paragraphes adressables. |
| `source_ids` | `string[]` | Oui | Sources citées. |
| `conflict_ids` | `string[]` | Oui | Conflits de sources éventuels. |

### 3.3 `Course` & `CourseLesson` (`drawer = "parcours_cours"`)

Leçons courtes séquencées + vue carte/arbre libre. **Invariant strict : aucun champ `temporal_maturity` n'est autorisé sur `Course` ni sur `CourseLesson`.**

#### `Course`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique du parcours. |
| `title` | `string` | Oui | Titre du parcours. |
| `topic_ids` | `string[]` | Oui | Au moins 1 `Topic.id`. |
| `identity_card` | `CourseIdentityCard` | **Oui** | `{ scope, dominant_tradition, acknowledged_blind_spots[] }` — obligatoire par parcours. |
| `lesson_ids` | `string[]` | Oui | Liste ordonnée non vide des `CourseLesson.id` rattachés. |
| ~~`temporal_maturity`~~ | *interdit* | **Non** | Rejeté par le schéma JSON et par `validate_model.py`. |

#### `CourseLesson`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique de la leçon. |
| `drawer` | `"parcours_cours"` | Oui | Discriminant fixe. |
| `course_id` | `string` | Oui | Référence `Course.id`. |
| `sequence_order` | `integer` | Oui | Position séquentielle dans le parcours (`>= 1`). |
| `title` | `string` | Oui | Titre de la leçon. |
| `estimated_minutes` | `integer` | Oui | Durée courte (`>= 1`). |
| `recommended_prerequisite_ids` | `string[]` | Oui | Prérequis **conseillés et non bloquants** (graphe orienté acyclique / DAG dans le parcours). |
| `chapter_framing_note` | `ChapterFramingNote \| null` | Oui | `null` par défaut. Renseigné **uniquement** lorsque l'angle, l'échelle ou la période change : `{ changed_dimensions[], note }`. |
| `is_preprint_or_controversy` | `boolean` | Oui | Active le bandeau d'alerte explicite (Option B). |
| `document_nature` | `DocumentNatureBadge` | Oui | Badge 1. |
| `verification_state` | `VerificationStateBadge` | Oui | Badge 2. |
| `limits_box` | `LimitsBox` | **Oui** | Encart permanent compact. |
| `paragraphs` | `ContentParagraph[]` | Oui | Corps de lecture adressable. |
| `source_ids` | `string[]` | Oui | Sources citées. |
| `conflict_ids` | `string[]` | Oui | Conflits de sources éventuels. |
| ~~`temporal_maturity`~~ | *interdit* | **Non** | Rejeté par le schéma JSON et par `validate_model.py`. |

---

## 4. Sources, conflits & archivage ciblé

### 4.1 `SourceRef`
| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique. |
| `doi_or_id` | `string` | Oui | DOI, ISBN, référence officielle ou identifiant pérenne. |
| `title` | `string` | Oui | Titre de la source. |
| `source_name` | `string` | Oui | Revue, institution, média ou éditeur. |
| `document_family` | `enum` | Oui | `etude_revue`, `texte_institutionnel`, `presse_recoupee`, `archive_cours`. |
| `document_nature` | `enum` | Oui | `source_primaire_institutionnelle`, `synthese_meta_analyse`, `presse_recoupee`, `signal_precoce`. |
| `url` | `string (uri)` | Oui | Lien source d'origine. |
| `published_at` | `string (date)` | Oui | Date de publication (`YYYY-MM-DD`). |
| `accessed_at` | `string (date-time)` | Oui | Date d'accès de référence. |

### 4.2 `SourceConflict`

En cas de conflit entre sources, **Lumen affiche les positions en parallèle sans trancher d'autorité**. Aucun champ de verdict (`winner`, `is_true`, `verdict`, `preferred_position`) n'est autorisé.

| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique. |
| `claim_in_dispute` | `string` | Oui | Formulation neutre du point de divergence. |
| `positions` | `ConflictPosition[]` | Oui | Au moins 2 positions datées et ordonnées par `methodological_rank` croissant (`1, 2, ...` uniques et strictement ordonnés). |

Chaque `ConflictPosition` contient : `position_id`, `methodological_rank`, `evidence_tier` (`synthese_meta_analyse`, `etude_primaire`, `rapport_institutionnel`, `enquete_presse`, `signal_precoce`), `source_id`, `dated_at`, `summary`.

### 4.3 `SourceSnapshot` (archivage ciblé anti-liens morts)

Créé **uniquement** lorsqu'une fiche est sauvegardée, annotée personnellement, ou rattachée à un cours suivi (`trigger_reason` ∈ `{saved, annotated, course_followed}`). Aucun archivage massif aveugle.

| Champ | Type | Obligatoire | Contrainte / rôle |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Oui | Identifiant unique. |
| `source_id` | `string` | Oui | Référence `SourceRef.id`. |
| `target_drawer` | `enum` | Oui | `digest_flash`, `dossier_long`, `parcours_cours`. |
| `target_id` | `string` | Oui | Identifiant de la fiche/leçon justifiant l'archivage. |
| `trigger_reason` | `enum` | Oui | `saved`, `annotated`, `course_followed`. |
| `verified_excerpt` | `string` | Oui | Extrait vérifié figé au moment de la capture. |
| `frozen_metadata` | `object` | Oui | `{ doi_or_id, title, source_name, canonical_url, accessed_at }`. |
| `availability_status` | `enum` | Oui | `disponible`, `indisponible`, `acces_restreint`, `retracte`. |
| `checked_at` | `string (date-time)` | Oui | Date du dernier contrôle de disponibilité externe. |

---

## 5. Annotations système vs couche personnelle

### 5.1 `SystemAnnotation` (couche éditoriale & système)
Conforme intégralement à [`docs/contrat_surlignages.md`](contrat_surlignages.md) :
- `id`, `target_drawer`, `target_id`, `anchor` (`{ paragraph_id, exact_quote, start_offset, end_offset }`), `category` (`fait_conteste | cadre_manquant | cadrage_rhetorique`), `short_justification` (<= 280 car.), `is_isolated_word_exception`, `exception_rationale`.
- Champs conditionnels :
  - `supporting_source_ids[]` (obligatoire si `fait_conteste`) ;
  - `missing_dimensions[]` (obligatoire si `cadre_manquant`) ;
  - `rhetorical_pattern` (obligatoire si `cadrage_rhetorique`).

### 5.2 Couche personnelle (utilisateur)

- **`PersonalHighlight`** : `id`, `target_drawer`, `target_id`, `anchor` (`paragraph_id`, `exact_quote`, `start_offset`, `end_offset`), `color` (`sable | sauge | ardoise | ambre`), `created_at`, `updated_at`.
- **`PersonalNote`** : `id`, `target_drawer`, `target_id`, `highlight_id` (`string | null`), `body_markdown`, `created_at`, `updated_at`.
- **`UserItemState`** :
  - `target_drawer`, `target_id`, `is_saved` (`boolean`), `needs_review` (`boolean`, optionnel / défaut `false` : permet de marquer un *Digest flash* ou un *Dossier long* « À revoir »).
  - `reading_progress` (pour `dossier_long`, sinon `null`) : `{ chapter_id, paragraph_id, local_progress_ratio }` avec `0.0 <= local_progress_ratio <= 1.0`.
  - `lesson_status` (pour `parcours_cours`, sinon `null`) : `non_commence | en_cours | termine | a_revoir`.
  - `light_reminder_dismissed_at` (`date-time | null`) : trace de l'ignorance en 1 clic du rappel léger Couche 3 dédié aux éléments « À revoir » (jamais bloquant).
- **`UserCourseEnrollment`** : `course_id`, `is_followed`, `enrolled_at`.

---

## 6. Mises à jour & historique (`UpdateEvent`)

Routage strict en 3 canaux afin de protéger l'onglet **Mises à jour** du bruit :

| `severity` | `channel` imposé | `marks_item` | `target_drawer` | Cas d'usage |
| :--- | :--- | :--- | :--- | :--- |
| `critique` | `updates_tab` | **`true`** | Tout tiroir | Rétractation, erratum chiffré ou correction méthodologique majeure. |
| `mineure` | `item_history` | **`false`** | Tout tiroir | Reformulation mineure, précision bibliographique, lien corrigé sans impact de fond. |
| `evolution_cours` | `course_card` | `true` ou `false` | **`parcours_cours`** uniquement | Refonte ou ajout d'une leçon / mise à jour sur la fiche du parcours (**n'encombre jamais l'onglet Mises à jour**). |

Champs : `id`, `target_drawer`, `target_id`, `course_id` (obligatoire si `evolution_cours`), `severity`, `channel`, `marks_item`, `summary`, `occurred_at`, `source_ids[]`.

---

## 7. Contrat d'export ouvert (JSON & Markdown)

### 7.1 Export JSON (par fiche ou complet)
Les deux couches restent explicitement séparées à la racine :

```json
{
  "export_version": "1.0",
  "exported_at": "2026-12-25T15:00:00Z",
  "item": { "drawer": "digest_flash", "id": "df-001", "title": "..." },
  "sources": [
    { "id": "src-001", "doi_or_id": "10.xxxx/...", "title": "...", "url": "...", "accessed_at": "2026-12-20T09:00:00Z" }
  ],
  "system_annotations": [
    { "id": "sys-ann-001", "category": "cadre_manquant", "anchor": { "paragraph_id": "p-01", "exact_quote": "...", "start_offset": 0, "end_offset": 42 }, "short_justification": "..." }
  ],
  "personal_annotations": {
    "highlights": [
      { "id": "ph-001", "color": "sable", "anchor": { "paragraph_id": "p-01", "exact_quote": "...", "start_offset": 45, "end_offset": 80 } }
    ],
    "notes": [
      { "id": "pn-001", "highlight_id": "ph-001", "body_markdown": "..." }
    ]
  }
}
```

### 7.2 Export Markdown (gabarit par fiche)

```markdown
# <Titre de la fiche>

- **Tiroir :** Digest flash | Dossier long | Parcours de cours
- **Nature du document :** <nature> (<document_family>)
- **État de contrôle :** <corroboration_status> · Vérifié le <date> · Correction : <correction_status>
- **Maturité temporelle :** <a_chaud | en_consolidation | stabilise> _(omise pour les Parcours de cours)_

## Limites & contre-arguments
<compact_summary>
- [Limite méthodologique] ...

## Annotations système (lecture seule)
- **[Fait contesté]** « ... » — <short_justification> _(sources : src-...)_

## Mes notes & surlignages personnels
- [Surlignage sable] « ... »
  - Note : ...

## Sources & dates d'accès
- [src-...] Titre — Source (`doi_or_id`) — consulté le `accessed_at`
```

---

## 8. Points d'extension v2+ (préparés sans surcharge)

- **Module quiz / cartes mémoire (SRS) :** s'attachera aux identifiants stables (`id`) de `CourseLesson`, `LongDossier`, `DigestFlash` et `PersonalNote` sans modifier les schémas existants.
- **Liens transversaux (`CrossLink`) :** future entité `{ id, from_drawer, from_id, to_drawer, to_id, relation_kind }` reliant cours, dossiers et fiches flash.

---

## 9. Arbitrages V1 validés

1. **Stack technique PWA V1 :** **React + TypeScript + Vite + PWA (`vite-plugin-pwa`) + IndexedDB**, avec styles en CSS natif (Vanilla CSS), tests unitaires Vitest et sans dépendance lourde superflue.
2. **Portée du *Mode lecture nue* :** masque **uniquement** les surlignages automatiques (`SystemAnnotation`) ; les surlignages et notes personnels restent visibles.
3. **Rappel léger Couche 3 (ignorable en 1 clic) :** dédié à la **reprise / relecture** sur les éléments marqués **« À revoir »** (`lesson_status === "a_revoir"` ou `needs_review === true`). Les contenus *prépublication* / *à chaud* conservent leur bandeau d'alerte dédié.
4. **Synchronisation V1 :** **local-first pur** (IndexedDB + import/export JSON et Markdown), sans backend distant dès la V1.
