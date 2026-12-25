export type DrawerKind = "digest_flash" | "dossier_long" | "parcours_cours";

export type TemporalMaturity = "a_chaud" | "en_consolidation" | "stabilise";

export type DocumentFamily =
  | "etude_revue"
  | "texte_institutionnel"
  | "presse_recoupee"
  | "archive_cours";

export type DocumentNature =
  | "source_primaire_institutionnelle"
  | "synthese_meta_analyse"
  | "presse_recoupee"
  | "signal_precoce";

export type CorroborationStatus =
  | "recoupe_multi_sources"
  | "source_unique_identifiee"
  | "en_cours_recoupement"
  | "indexe_non_recoupe";

export type UncheckedReason =
  | "texte_absent"
  | "texte_tronque"
  | "format_non_analysable"
  | "analyse_non_lancee";

export type CorrectionStatus =
  | "aucun"
  | "erratum"
  | "correction_majeure"
  | "retractation";

export type AnnotationCategory =
  | "fait_conteste"
  | "cadre_manquant"
  | "cadrage_rhetorique";

export type MissingDimension = "perimetre" | "echantillon" | "periode" | "methode";

export type FramingDimension = "angle" | "echelle" | "periode";

export type LessonStatus = "non_commence" | "en_cours" | "termine" | "a_revoir";

export type PersonalHighlightColor = "sable" | "sauge" | "ardoise" | "ambre";

export type SnapshotTriggerReason = "saved" | "annotated" | "course_followed";

export type AvailabilityStatus =
  | "disponible"
  | "indisponible"
  | "acces_restreint"
  | "retracte";

export type UpdateSeverity = "critique" | "mineure" | "evolution_cours";

export type UpdateChannel = "updates_tab" | "item_history" | "course_card";

export type FocusPriority = "prioritaire" | "normal" | "pause";

export type SynthesisMode = "ai_grounded";

export interface DailyFlashState {
  dateKey: string;
  activeIds: string[];
  rotationIndex: number;
}

export interface Topic {
  id: string;
  slug: string;
  label: string;
  parent_id: string | null;
  is_pole: boolean;
  focusPriority?: FocusPriority;
}

export interface PolePreference {
  pole_id: string;
  show_preprints_and_controversies: boolean;
}

export interface ContentParagraph {
  id: string;
  text: string;
}

export interface ContentChapter {
  id: string;
  order: number;
  title: string;
  paragraphs: ContentParagraph[];
}

export interface DocumentNatureBadge {
  nature: DocumentNature;
  document_family: DocumentFamily;
}

export interface VerificationStateBadge {
  corroboration_status: CorroborationStatus;
  textual_check_status: "effectue" | "non_effectue";
  unchecked_reason: UncheckedReason | null;
  last_verified_at: string | null;
  correction_status: CorrectionStatus;
}

export interface LimitsItem {
  kind: "limite_methodologique" | "contre_argument" | "zone_grise";
  summary: string;
  source_ids: string[];
}

export interface LimitsBox {
  compact_summary: string;
  items: LimitsItem[];
}

export interface TextAnchor {
  paragraph_id: string;
  exact_quote: string;
  start_offset: number;
  end_offset: number;
}

export interface SourceRef {
  id: string;
  doi_or_id: string;
  title: string;
  source_name: string;
  document_family: DocumentFamily;
  document_nature: DocumentNature;
  url: string;
  published_at: string;
  accessed_at: string;
}

export interface ConflictPosition {
  position_id: string;
  methodological_rank: number;
  evidence_tier:
    | "synthese_meta_analyse"
    | "etude_primaire"
    | "rapport_institutionnel"
    | "enquete_presse"
    | "signal_precoce";
  source_id: string;
  dated_at: string;
  summary: string;
}

export interface SourceConflict {
  id: string;
  claim_in_dispute: string;
  positions: ConflictPosition[];
}

export interface DigestFlash {
  id: string;
  drawer: "digest_flash";
  title: string;
  topic_ids: string[];
  estimated_minutes: number;
  temporal_maturity: TemporalMaturity;
  is_preprint_or_controversy: boolean;
  document_nature: DocumentNatureBadge;
  verification_state: VerificationStateBadge;
  limits_box: LimitsBox;
  paragraphs: ContentParagraph[];
  source_ids: string[];
  conflict_ids: string[];
}

export interface LongDossier {
  id: string;
  drawer: "dossier_long";
  title: string;
  topic_ids: string[];
  estimated_minutes: number;
  scope: string;
  temporal_maturity: TemporalMaturity;
  is_preprint_or_controversy: boolean;
  document_nature: DocumentNatureBadge;
  verification_state: VerificationStateBadge;
  limits_box: LimitsBox;
  chapters: ContentChapter[];
  source_ids: string[];
  conflict_ids: string[];
}

export interface CourseIdentityCard {
  scope: string;
  dominant_tradition: string;
  acknowledged_blind_spots: string[];
}

export interface ChapterFramingNote {
  changed_dimensions: FramingDimension[];
  note: string;
}

export interface Course {
  id: string;
  title: string;
  topic_ids: string[];
  identity_card: CourseIdentityCard;
  lesson_ids: string[];
  synthesis_mode: SynthesisMode;
  reference_source_ids?: string[];
  temporal_maturity?: never;
}

export interface CourseLesson {
  id: string;
  drawer: "parcours_cours";
  course_id: string;
  sequence_order: number;
  title: string;
  estimated_minutes: number;
  recommended_prerequisite_ids: string[];
  chapter_framing_note: ChapterFramingNote | null;
  synthesis_mode: SynthesisMode;
  source_refs: string[];
  is_preprint_or_controversy: boolean;
  document_nature: DocumentNatureBadge;
  verification_state: VerificationStateBadge;
  limits_box: LimitsBox;
  paragraphs: ContentParagraph[];
  source_ids: string[];
  conflict_ids: string[];
  temporal_maturity?: never;
}

export type LumenItem = DigestFlash | LongDossier | CourseLesson;

export interface SystemAnnotation {
  id: string;
  target_drawer: DrawerKind;
  target_id: string;
  anchor: TextAnchor;
  category: AnnotationCategory;
  short_justification: string;
  is_isolated_word_exception: boolean;
  exception_rationale: string | null;
  supporting_source_ids?: string[];
  missing_dimensions?: MissingDimension[];
  rhetorical_pattern?: string;
}

export interface UpdateEvent {
  id: string;
  target_drawer: DrawerKind;
  target_id: string;
  course_id: string | null;
  severity: UpdateSeverity;
  channel: UpdateChannel;
  marks_item: boolean;
  summary: string;
  occurred_at: string;
  source_ids: string[];
}

export interface PersonalHighlight {
  id: string;
  target_drawer: DrawerKind;
  target_id: string;
  anchor: TextAnchor;
  color: PersonalHighlightColor;
  created_at: string;
  updated_at: string;
}

export interface PersonalNote {
  id: string;
  target_drawer: DrawerKind;
  target_id: string;
  highlight_id: string | null;
  body_markdown: string;
  created_at: string;
  updated_at: string;
}

export interface ReadingProgress {
  chapter_id: string;
  paragraph_id: string;
  local_progress_ratio: number;
}

export interface UserItemState {
  target_drawer: DrawerKind;
  target_id: string;
  is_saved: boolean;
  needs_review?: boolean;
  reading_progress: ReadingProgress | null;
  lesson_status: LessonStatus | null;
  light_reminder_dismissed_at: string | null;
}

export interface UserCourseEnrollment {
  course_id: string;
  is_followed: boolean;
  enrolled_at: string;
}

export interface FrozenMetadata {
  doi_or_id: string;
  title: string;
  source_name: string;
  canonical_url: string;
  accessed_at: string;
}

export interface SourceSnapshot {
  id: string;
  source_id: string;
  target_drawer: DrawerKind;
  target_id: string;
  trigger_reason: SnapshotTriggerReason;
  verified_excerpt: string;
  frozen_metadata: FrozenMetadata;
  availability_status: AvailabilityStatus;
  checked_at: string;
}

export interface LumenBundle {
  schema_version: "1.0.0" | "1.1.0";
  generated_at: string;
  topics: Topic[];
  pole_preferences: PolePreference[];
  sources: SourceRef[];
  source_conflicts: SourceConflict[];
  digest_flashes: DigestFlash[];
  long_dossiers: LongDossier[];
  courses: Course[];
  course_lessons: CourseLesson[];
  system_annotations: SystemAnnotation[];
  update_events: UpdateEvent[];
  personal_highlights: PersonalHighlight[];
  personal_notes: PersonalNote[];
  user_item_states: UserItemState[];
  user_course_enrollments: UserCourseEnrollment[];
  source_snapshots: SourceSnapshot[];
}

export interface EditorialBundle {
  schema_version: "1.0.0" | "1.1.0";
  generated_at: string;
  topics: Topic[];
  sources: SourceRef[];
  source_conflicts: SourceConflict[];
  digest_flashes: DigestFlash[];
  long_dossiers: LongDossier[];
  courses: Course[];
  course_lessons: CourseLesson[];
  system_annotations: SystemAnnotation[];
  update_events: UpdateEvent[];
}

export type ActiveTab = "flash" | "dossiers" | "cours" | "updates" | "library";

export type CategoryVisibilityMap = Record<AnnotationCategory, boolean>;

export type ThemeMode = "light" | "dark";
