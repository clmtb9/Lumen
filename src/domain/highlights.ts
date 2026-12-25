import type {
  AnnotationCategory,
  AvailabilityStatus,
  CategoryVisibilityMap,
  CorroborationStatus,
  CorrectionStatus,
  DocumentFamily,
  DocumentNature,
  DrawerKind,
  LessonStatus,
  MissingDimension,
  PersonalHighlight,
  PersonalHighlightColor,
  SystemAnnotation,
  TemporalMaturity,
  UncheckedReason,
  VerificationStateBadge,
} from "./types";

/** Libellés verrouillés mot pour mot (docs/contrat_surlignages.md). */
export const EMPTY_STATE_CHECKED =
  "Aucun signalement automatique sur les critères actifs";
export const EMPTY_STATE_UNCHECKED = "Contrôle textuel non effectué";

export const ALL_ANNOTATION_CATEGORIES: AnnotationCategory[] = [
  "fait_conteste",
  "cadre_manquant",
  "cadrage_rhetorique",
];

/** Cadrage rhétorique masqué par défaut sur Digest flash uniquement. */
export const DEFAULT_CATEGORY_VISIBILITY: Record<DrawerKind, CategoryVisibilityMap> = {
  digest_flash: {
    fait_conteste: true,
    cadre_manquant: true,
    cadrage_rhetorique: false,
  },
  dossier_long: {
    fait_conteste: true,
    cadre_manquant: true,
    cadrage_rhetorique: true,
  },
  parcours_cours: {
    fait_conteste: true,
    cadre_manquant: true,
    cadrage_rhetorique: true,
  },
};

export const ANNOTATION_CATEGORY_LABELS: Record<AnnotationCategory, string> = {
  fait_conteste: "Fait contesté",
  cadre_manquant: "Cadre manquant",
  cadrage_rhetorique: "Cadrage rhétorique",
};

export const MISSING_DIMENSION_LABELS: Record<MissingDimension, string> = {
  perimetre: "Périmètre",
  echantillon: "Échantillon",
  periode: "Période",
  methode: "Méthode",
};

export const DRAWER_LABELS: Record<DrawerKind, string> = {
  digest_flash: "Digest flash",
  dossier_long: "Dossier long",
  parcours_cours: "Parcours de cours",
};

export const DOCUMENT_NATURE_LABELS: Record<DocumentNature, string> = {
  source_primaire_institutionnelle: "Source primaire / institutionnelle",
  synthese_meta_analyse: "Synthèse / méta-analyse",
  presse_recoupee: "Presse recoupée",
  signal_precoce: "Signal précoce",
};

export const DOCUMENT_FAMILY_LABELS: Record<DocumentFamily, string> = {
  etude_revue: "Étude / revue",
  texte_institutionnel: "Texte institutionnel",
  presse_recoupee: "Presse recoupée",
  archive_cours: "Archive / cours",
};

export const CORROBORATION_LABELS: Record<CorroborationStatus, string> = {
  recoupe_multi_sources: "Recoupé (multi-sources)",
  source_unique_identifiee: "Source unique identifiée",
  en_cours_recoupement: "En cours de recoupement",
  indexe_non_recoupe: "Indexé (non recoupé)",
};

export const CORRECTION_LABELS: Record<CorrectionStatus, string> = {
  aucun: "Aucune correction",
  erratum: "Erratum signalé",
  correction_majeure: "Correction majeure",
  retractation: "Rétracté",
};

export const TEMPORAL_MATURITY_LABELS: Record<TemporalMaturity, string> = {
  a_chaud: "À chaud",
  en_consolidation: "En consolidation",
  stabilise: "Stabilisé",
};

export const UNCHECKED_REASON_LABELS: Record<UncheckedReason, string> = {
  texte_absent: "Texte source absent",
  texte_tronque: "Texte tronqué ou partiel",
  format_non_analysable: "Format non analysable",
  analyse_non_lancee: "Analyse non lancée",
};

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  non_commence: "Non commencé",
  en_cours: "En cours",
  termine: "Terminé",
  a_revoir: "À revoir",
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  disponible: "Source disponible",
  indisponible: "Source externe indisponible",
  acces_restreint: "Accès restreint",
  retracte: "Source rétractée",
};

export const PERSONAL_COLOR_LABELS: Record<PersonalHighlightColor, string> = {
  sable: "Sable",
  sauge: "Sauge",
  ardoise: "Ardoise",
  ambre: "Ambre",
};

export const FORBIDDEN_CATCHALL_TERMS = [
  "tendancieux",
  "tendancieuse",
  "biaise",
  "biaisee",
  "faux",
  "fausse",
  "propagande",
  "manipulateur",
  "manipulatrice",
  "desinformation",
];

export function findForbiddenCatchallTerms(text: string): string[] {
  const normalized = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return FORBIDDEN_CATCHALL_TERMS.filter((term) =>
    new RegExp(`\\b${term}\\b`).test(normalized),
  );
}

/**
 * Filtre les annotations système visibles.
 * Décision V1 : le Mode lecture nue masque UNIQUEMENT les surlignages système.
 */
export function getVisibleSystemAnnotations(
  annotations: SystemAnnotation[],
  activeCategories: CategoryVisibilityMap,
  bareReadingMode: boolean,
): SystemAnnotation[] {
  if (bareReadingMode) {
    return [];
  }
  return annotations.filter((ann) => activeCategories[ann.category]);
}

export interface EmptyHighlightNotice {
  kind: "unchecked" | "checked_empty";
  label: string;
  reasonLabel?: string;
  hiddenByCategory: Partial<Record<AnnotationCategory, number>>;
  totalHiddenByCategory: number;
  hiddenByBareMode: number;
}

export function getEmptyHighlightNotice(
  verificationState: VerificationStateBadge,
  allItemAnnotations: SystemAnnotation[],
  activeCategories: CategoryVisibilityMap,
  bareReadingMode: boolean,
): EmptyHighlightNotice | null {
  if (verificationState.textual_check_status === "non_effectue") {
    return {
      kind: "unchecked",
      label: EMPTY_STATE_UNCHECKED,
      reasonLabel: verificationState.unchecked_reason
        ? UNCHECKED_REASON_LABELS[verificationState.unchecked_reason]
        : "Motif non précisé",
      hiddenByCategory: {},
      totalHiddenByCategory: 0,
      hiddenByBareMode: 0,
    };
  }

  const visible = getVisibleSystemAnnotations(
    allItemAnnotations,
    activeCategories,
    bareReadingMode,
  );

  if (visible.length > 0) {
    return null;
  }

  const hiddenByCategory: Partial<Record<AnnotationCategory, number>> = {};
  let totalHiddenByCategory = 0;
  let hiddenByBareMode = 0;

  for (const ann of allItemAnnotations) {
    if (!activeCategories[ann.category]) {
      hiddenByCategory[ann.category] = (hiddenByCategory[ann.category] ?? 0) + 1;
      totalHiddenByCategory += 1;
    } else if (bareReadingMode) {
      hiddenByBareMode += 1;
    }
  }

  return {
    kind: "checked_empty",
    label: EMPTY_STATE_CHECKED,
    hiddenByCategory,
    totalHiddenByCategory,
    hiddenByBareMode,
  };
}

export interface TextSegment {
  start: number;
  end: number;
  text: string;
  systemAnnotations: SystemAnnotation[];
  personalHighlights: PersonalHighlight[];
}

/**
 * Découpe un paragraphe en segments contigus sans perte ni décalage,
 * en gérant proprement les chevauchements entre annotations système et personnelles.
 */
export function segmentParagraphText(
  text: string,
  visibleSystemAnnotations: SystemAnnotation[],
  personalHighlights: PersonalHighlight[],
): TextSegment[] {
  const length = text.length;
  if (length === 0) {
    return [];
  }

  const boundarySet = new Set<number>([0, length]);
  for (const ann of visibleSystemAnnotations) {
    const start = Math.max(0, Math.min(length, ann.anchor.start_offset));
    const end = Math.max(0, Math.min(length, ann.anchor.end_offset));
    if (start < end) {
      boundarySet.add(start);
      boundarySet.add(end);
    }
  }
  for (const ph of personalHighlights) {
    const start = Math.max(0, Math.min(length, ph.anchor.start_offset));
    const end = Math.max(0, Math.min(length, ph.anchor.end_offset));
    if (start < end) {
      boundarySet.add(start);
      boundarySet.add(end);
    }
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (start >= end) continue;

    const sys = visibleSystemAnnotations.filter(
      (a) => a.anchor.start_offset <= start && a.anchor.end_offset >= end,
    );
    const pers = personalHighlights.filter(
      (h) => h.anchor.start_offset <= start && h.anchor.end_offset >= end,
    );

    segments.push({
      start,
      end,
      text: text.slice(start, end),
      systemAnnotations: sys,
      personalHighlights: pers,
    });
  }

  return segments;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "non datée";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
