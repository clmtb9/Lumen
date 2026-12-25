import {
  ANNOTATION_CATEGORY_LABELS,
  CORRECTION_LABELS,
  CORROBORATION_LABELS,
  DOCUMENT_FAMILY_LABELS,
  DOCUMENT_NATURE_LABELS,
  DRAWER_LABELS,
  PERSONAL_COLOR_LABELS,
  TEMPORAL_MATURITY_LABELS,
  findForbiddenCatchallTerms,
} from "./highlights";
import type {
  DrawerKind,
  LumenBundle,
  LumenItem,
  PersonalHighlight,
  PersonalNote,
  SourceRef,
  SystemAnnotation,
} from "./types";

export interface ItemExportPayload {
  export_version: "1.0";
  exported_at: string;
  item: {
    drawer: DrawerKind;
    id: string;
    title: string;
    temporal_maturity?: string;
    scope?: string;
  };
  sources: Array<{
    id: string;
    doi_or_id: string;
    title: string;
    source_name: string;
    url: string;
    accessed_at: string;
  }>;
  system_annotations: SystemAnnotation[];
  personal_annotations: {
    highlights: PersonalHighlight[];
    notes: PersonalNote[];
  };
}

function findItem(
  bundle: LumenBundle,
  drawer: DrawerKind,
  id: string,
): LumenItem | undefined {
  if (drawer === "digest_flash") {
    return bundle.digest_flashes.find((i) => i.id === id);
  }
  if (drawer === "dossier_long") {
    return bundle.long_dossiers.find((i) => i.id === id);
  }
  return bundle.course_lessons.find((i) => i.id === id);
}

/**
 * Export JSON par fiche avec séparation stricte entre annotations système
 * et annotations personnelles.
 */
export function exportItemToJson(
  bundle: LumenBundle,
  drawer: DrawerKind,
  itemId: string,
  exportedAt = new Date().toISOString(),
): ItemExportPayload {
  const item = findItem(bundle, drawer, itemId);
  if (!item) {
    throw new Error(`Fiche introuvable pour l'export : ${drawer}/${itemId}`);
  }

  const sourcesById = new Map<string, SourceRef>(
    bundle.sources.map((s) => [s.id, s]),
  );
  const sources = item.source_ids
    .map((sid) => sourcesById.get(sid))
    .filter((s): s is SourceRef => Boolean(s))
    .map((s) => ({
      id: s.id,
      doi_or_id: s.doi_or_id,
      title: s.title,
      source_name: s.source_name,
      url: s.url,
      accessed_at: s.accessed_at,
    }));

  const systemAnnotations = bundle.system_annotations.filter(
    (a) => a.target_drawer === drawer && a.target_id === itemId,
  );
  const highlights = bundle.personal_highlights.filter(
    (h) => h.target_drawer === drawer && h.target_id === itemId,
  );
  const notes = bundle.personal_notes.filter(
    (n) => n.target_drawer === drawer && n.target_id === itemId,
  );

  const itemMeta: ItemExportPayload["item"] = {
    drawer,
    id: item.id,
    title: item.title,
  };
  if (item.drawer !== "parcours_cours") {
    itemMeta.temporal_maturity = item.temporal_maturity;
  }
  if (item.drawer === "dossier_long") {
    itemMeta.scope = item.scope;
  }

  return {
    export_version: "1.0",
    exported_at: exportedAt,
    item: itemMeta,
    sources,
    system_annotations: systemAnnotations,
    personal_annotations: {
      highlights,
      notes,
    },
  };
}

/**
 * Export Markdown par fiche respectant le gabarit de docs/modele_donnees.md.
 */
export function exportItemToMarkdown(
  bundle: LumenBundle,
  drawer: DrawerKind,
  itemId: string,
): string {
  const item = findItem(bundle, drawer, itemId);
  if (!item) {
    throw new Error(`Fiche introuvable pour l'export Markdown : ${drawer}/${itemId}`);
  }

  const sourcesById = new Map<string, SourceRef>(
    bundle.sources.map((s) => [s.id, s]),
  );
  const systemAnnotations = bundle.system_annotations.filter(
    (a) => a.target_drawer === drawer && a.target_id === itemId,
  );
  const highlights = bundle.personal_highlights.filter(
    (h) => h.target_drawer === drawer && h.target_id === itemId,
  );
  const notes = bundle.personal_notes.filter(
    (n) => n.target_drawer === drawer && n.target_id === itemId,
  );

  const lines: string[] = [
    `# ${item.title}`,
    "",
    `- **Tiroir :** ${DRAWER_LABELS[drawer]}`,
    `- **Nature du document :** ${DOCUMENT_NATURE_LABELS[item.document_nature.nature]} (${DOCUMENT_FAMILY_LABELS[item.document_nature.document_family]})`,
    `- **État de contrôle :** ${CORROBORATION_LABELS[item.verification_state.corroboration_status]} · Vérifié le ${item.verification_state.last_verified_at ?? "non vérifié"} · Correction : ${CORRECTION_LABELS[item.verification_state.correction_status]}`,
  ];

  if (item.drawer !== "parcours_cours") {
    lines.push(
      `- **Maturité temporelle :** ${TEMPORAL_MATURITY_LABELS[item.temporal_maturity]}`,
    );
  }
  if (item.drawer === "dossier_long") {
    lines.push(`- **Périmètre :** ${item.scope}`);
  }

  lines.push("", "## Limites & contre-arguments", item.limits_box.compact_summary);
  for (const lim of item.limits_box.items) {
    lines.push(`- [${lim.kind}] ${lim.summary}`);
  }

  lines.push("", "## Annotations système (lecture seule)");
  if (systemAnnotations.length === 0) {
    if (item.verification_state.textual_check_status === "non_effectue") {
      lines.push(
        `- Contrôle textuel non effectué (${item.verification_state.unchecked_reason ?? "motif non précisé"}).`,
      );
    } else {
      lines.push("- Aucun signalement automatique sur les critères actifs.");
    }
  } else {
    for (const ann of systemAnnotations) {
      const refSuffix =
        ann.supporting_source_ids && ann.supporting_source_ids.length > 0
          ? ` _(sources : ${ann.supporting_source_ids.join(", ")})_`
          : "";
      lines.push(
        `- **[${ANNOTATION_CATEGORY_LABELS[ann.category]}]** « ${ann.anchor.exact_quote} » — ${ann.short_justification}${refSuffix}`,
      );
    }
  }

  lines.push("", "## Mes notes & surlignages personnels");
  const linkedNoteIds = new Set<string>();
  if (highlights.length === 0 && notes.length === 0) {
    lines.push("- Aucune note ni surlignage personnel.");
  } else {
    for (const ph of highlights) {
      lines.push(
        `- [Surlignage ${PERSONAL_COLOR_LABELS[ph.color]}] « ${ph.anchor.exact_quote} »`,
      );
      const attached = notes.filter((n) => n.highlight_id === ph.id);
      for (const n of attached) {
        linkedNoteIds.add(n.id);
        lines.push(`  - Note : ${n.body_markdown}`);
      }
    }
    for (const n of notes) {
      if (!linkedNoteIds.has(n.id)) {
        lines.push(`- [Note libre] ${n.body_markdown}`);
      }
    }
  }

  lines.push("", "## Sources & dates d'accès");
  for (const sid of item.source_ids) {
    const src = sourcesById.get(sid);
    if (src) {
      lines.push(
        `- [${src.id}] ${src.title} — ${src.source_name} (\`${src.doi_or_id}\`) — consulté le \`${src.accessed_at}\``,
      );
    }
  }

  return `${lines.join("\n")}\n`;
}

export function exportFullBundleJson(bundle: LumenBundle): string {
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const REQUIRED_KEYS: Array<keyof LumenBundle> = [
  "schema_version",
  "generated_at",
  "topics",
  "pole_preferences",
  "sources",
  "source_conflicts",
  "digest_flashes",
  "long_dossiers",
  "courses",
  "course_lessons",
  "system_annotations",
  "update_events",
  "personal_highlights",
  "personal_notes",
  "user_item_states",
  "user_course_enrollments",
  "source_snapshots",
];

const VALID_CATEGORIES = new Set([
  "fait_conteste",
  "cadre_manquant",
  "cadrage_rhetorique",
]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  bundle?: LumenBundle;
}

/**
 * Validation client des invariants critiques avant tout import JSON local-first.
 */
export function validateImportedBundle(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, errors: ["Le fichier JSON doit contenir un objet racine."] };
  }

  const candidate = raw as Record<string, unknown>;
  for (const key of REQUIRED_KEYS) {
    if (!(key in candidate)) {
      errors.push(`Clé racine manquante : ${key}`);
    }
  }
  if (candidate.schema_version !== "1.0.0") {
    errors.push(`Version de schéma non supportée : ${String(candidate.schema_version)}`);
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const bundle = candidate as unknown as LumenBundle;

  for (const course of bundle.courses) {
    if ("temporal_maturity" in (course as unknown as Record<string, unknown>)) {
      errors.push(`'temporal_maturity' est strictement interdit sur le parcours ${course.id}.`);
    }
  }
  for (const lesson of bundle.course_lessons) {
    if ("temporal_maturity" in (lesson as unknown as Record<string, unknown>)) {
      errors.push(`'temporal_maturity' est strictement interdit sur la leçon ${lesson.id}.`);
    }
  }

  const sysIds = new Set<string>();
  for (const ann of bundle.system_annotations) {
    sysIds.add(ann.id);
    if (!VALID_CATEGORIES.has(ann.category)) {
      errors.push(`Catégorie de surlignage interdite : ${String(ann.category)}`);
    }
    const badTerms = [
      ...findForbiddenCatchallTerms(ann.short_justification ?? ""),
      ...findForbiddenCatchallTerms(ann.rhetorical_pattern ?? ""),
      ...findForbiddenCatchallTerms(ann.exception_rationale ?? ""),
    ];
    if (badTerms.length > 0) {
      errors.push(
        `Terme fourre-tout interdit dans ${ann.id} : ${Array.from(new Set(badTerms)).join(", ")}.`,
      );
    }
  }

  for (const ph of bundle.personal_highlights) {
    if (sysIds.has(ph.id)) {
      errors.push(`Collision d'identifiant système / personnel : ${ph.id}.`);
    }
  }
  for (const pn of bundle.personal_notes) {
    if (sysIds.has(pn.id)) {
      errors.push(`Collision d'identifiant système / personnel : ${pn.id}.`);
    }
  }

  for (const ev of bundle.update_events) {
    if (ev.severity === "evolution_cours" && ev.channel !== "course_card") {
      errors.push(`L'événement ${ev.id} (evolution_cours) doit utiliser le canal course_card.`);
    }
    if (ev.severity === "critique" && ev.channel !== "updates_tab") {
      errors.push(`L'événement ${ev.id} (critique) doit utiliser le canal updates_tab.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, errors: [], bundle };
}
