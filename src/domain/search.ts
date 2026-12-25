import type {
  Course,
  CourseLesson,
  DrawerKind,
  LongDossier,
  LumenBundle,
  SourceRef,
} from "./types";

export interface LocalSearchResult {
  id: string;
  origin: "local";
  drawer: DrawerKind | "course";
  targetId: string;
  title: string;
  matchLocation: "Titre" | "Thème" | "Périmètre" | "Texte" | "Note personnelle" | "Archive" | "Source";
  snippet: string;
}

function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function makeSnippet(text: string, queryNorm: string): string {
  const normText = normalize(text);
  const idx = normText.indexOf(queryNorm);
  if (idx === -1) return text.slice(0, 140);
  const start = Math.max(0, idx - 45);
  const end = Math.min(text.length, idx + queryNorm.length + 75);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}

/**
 * Niveau 1 : recherche locale instantanée hors-ligne dans IndexedDB (lumen_v1).
 * Couvre titres, thèmes, périmètres, extraits, notes perso, archives et identifiants sources.
 */
export function searchLocalBundle(
  bundle: LumenBundle,
  rawQuery: string,
): LocalSearchResult[] {
  const query = rawQuery.trim();
  if (!query) return [];
  const qNorm = normalize(query);
  const results: LocalSearchResult[] = [];
  const seen = new Set<string>();

  const topicLabelsById = new Map(bundle.topics.map((t) => [t.id, t.label]));
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));

  function pushUnique(res: LocalSearchResult) {
    const key = `${res.drawer}:${res.targetId}:${res.matchLocation}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(res);
  }

  function resolveTitle(drawer: DrawerKind, id: string): string {
    if (drawer === "digest_flash") {
      return bundle.digest_flashes.find((i) => i.id === id)?.title ?? id;
    }
    if (drawer === "dossier_long") {
      return bundle.long_dossiers.find((i) => i.id === id)?.title ?? id;
    }
    return bundle.course_lessons.find((i) => i.id === id)?.title ?? id;
  }

  const allItems = [
    ...bundle.digest_flashes,
    ...bundle.long_dossiers,
    ...bundle.course_lessons,
  ];

  for (const item of allItems) {
    if (normalize(item.title).includes(qNorm)) {
      pushUnique({
        id: `loc-title-${item.drawer}-${item.id}`,
        origin: "local",
        drawer: item.drawer,
        targetId: item.id,
        title: item.title,
        matchLocation: "Titre",
        snippet: item.title,
      });
    }

    if (item.drawer === "dossier_long" && normalize(item.scope).includes(qNorm)) {
      pushUnique({
        id: `loc-scope-${item.id}`,
        origin: "local",
        drawer: item.drawer,
        targetId: item.id,
        title: item.title,
        matchLocation: "Périmètre",
        snippet: makeSnippet(item.scope, qNorm),
      });
    }

    const topicText =
      "topic_ids" in item
        ? item.topic_ids.map((tid) => topicLabelsById.get(tid) ?? "").join(" · ")
        : "";
    if (topicText && normalize(topicText).includes(qNorm)) {
      pushUnique({
        id: `loc-topic-${item.drawer}-${item.id}`,
        origin: "local",
        drawer: item.drawer,
        targetId: item.id,
        title: item.title,
        matchLocation: "Thème",
        snippet: topicText,
      });
    }

    const paragraphs =
      item.drawer === "dossier_long"
        ? item.chapters.flatMap((c) => c.paragraphs)
        : item.paragraphs;
    for (const p of paragraphs) {
      if (normalize(p.text).includes(qNorm)) {
        pushUnique({
          id: `loc-text-${item.drawer}-${item.id}`,
          origin: "local",
          drawer: item.drawer,
          targetId: item.id,
          title: item.title,
          matchLocation: "Texte",
          snippet: makeSnippet(p.text, qNorm),
        });
        break;
      }
    }

    for (const sid of item.source_ids) {
      const src = sourcesById.get(sid);
      if (!src) continue;
      const haystack = `${src.title} ${src.source_name} ${src.doi_or_id}`;
      if (normalize(haystack).includes(qNorm)) {
        pushUnique({
          id: `loc-src-${item.drawer}-${item.id}`,
          origin: "local",
          drawer: item.drawer,
          targetId: item.id,
          title: item.title,
          matchLocation: "Source",
          snippet: `${src.source_name} — ${src.title} (${src.doi_or_id})`,
        });
        break;
      }
    }
  }

  for (const note of bundle.personal_notes) {
    if (normalize(note.body_markdown).includes(qNorm)) {
      pushUnique({
        id: `loc-note-${note.id}`,
        origin: "local",
        drawer: note.target_drawer,
        targetId: note.target_id,
        title: resolveTitle(note.target_drawer, note.target_id),
        matchLocation: "Note personnelle",
        snippet: makeSnippet(note.body_markdown, qNorm),
      });
    }
  }

  for (const snap of bundle.source_snapshots) {
    const hay = `${snap.verified_excerpt} ${snap.frozen_metadata.title} ${snap.frozen_metadata.doi_or_id}`;
    if (normalize(hay).includes(qNorm)) {
      pushUnique({
        id: `loc-snap-${snap.id}`,
        origin: "local",
        drawer: snap.target_drawer,
        targetId: snap.target_id,
        title: resolveTitle(snap.target_drawer, snap.target_id),
        matchLocation: "Archive",
        snippet: makeSnippet(snap.verified_excerpt, qNorm),
      });
    }
  }

  return results;
}

export interface OnlineProposal {
  id: string;
  origin: "online_proposal";
  kind: "dossier_lead" | "course_outline";
  title: string;
  summary: string;
  sourceLabel: string;
  url?: string;
  doiOrId: string;
  statusNote: string;
  onlineVerified: boolean;
}

interface CrossrefItem {
  DOI?: string;
  title?: string[];
  "container-title"?: string[];
  URL?: string;
  issued?: { "date-parts"?: number[][] };
}

/**
 * Niveau 2 : exploration à la demande (en ligne via CrossRef public si disponible,
 * sinon propositions locales transparentes à vérifier).
 */
export async function exploreTopicOnline(
  rawQuery: string,
  bundle: LumenBundle,
  isOnline: boolean,
): Promise<{ proposals: OnlineProposal[]; mode: "crossref" | "offline_fallback" }> {
  const query = rawQuery.trim();
  const qNorm = normalize(query);
  const proposals: OnlineProposal[] = [];

  if (isOnline && typeof fetch === "function") {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(
        `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=3`,
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as {
          message?: { items?: CrossrefItem[] };
        };
        const items = data.message?.items ?? [];
        items.forEach((it, idx) => {
          const title = it.title?.[0]?.trim() || `Publication sur « ${query} »`;
          const journal = it["container-title"]?.[0]?.trim() || "CrossRef";
          const doi = it.DOI || `crossref-${idx + 1}`;
          proposals.push({
            id: `prop-crossref-${idx}-${Date.now()}`,
            origin: "online_proposal",
            kind: "dossier_lead",
            title,
            summary: `Piste d'étude détectée via CrossRef (${journal}). Texte intégral non vérifié dans Lumen : à lire et recouper avant intégration.`,
            sourceLabel: journal,
            url: it.URL || (it.DOI ? `https://doi.org/${it.DOI}` : undefined),
            doiOrId: doi,
            statusNote: "Proposition externe à vérifier · contrôle textuel non effectué",
            onlineVerified: true,
          });
        });
      }
    } catch {
      // Fallback hors-ligne gracieux ci-dessous.
    }
  }

  const matchedLocalSources = bundle.sources
    .filter((s) =>
      normalize(`${s.title} ${s.source_name} ${s.doi_or_id}`).includes(qNorm),
    )
    .slice(0, 3);

  const usedOnline = proposals.length > 0;
  if (!usedOnline) {
    proposals.push({
      id: `prop-dossier-draft-${Date.now()}`,
      origin: "online_proposal",
      kind: "dossier_lead",
      title: `Dossier à explorer : « ${query} »`,
      summary:
        "Aucune réponse CrossRef disponible dans ce contexte. Vous pouvez enregistrer un brouillon de recherche marqué « Contrôle textuel non effectué » pour y attacher vos sources réelles.",
      sourceLabel: isOnline ? "Hors réseau CrossRef" : "Mode hors-ligne",
      doiOrId: `DRAFT-${query.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20) || "sujet"}`,
      statusNote: "Proposition locale à vérifier · contrôle textuel non effectué",
      onlineVerified: false,
    });
  }

  const sourceHint =
    matchedLocalSources.length > 0
      ? matchedLocalSources.map((s) => s.source_name).join(", ")
      : "3 à 5 sources de référence à sélectionner en amont";

  proposals.push({
    id: `prop-course-outline-${Date.now()}`,
    origin: "online_proposal",
    kind: "course_outline",
    title: `Parcours IA sourcé à préparer : ${query}`,
    summary: `Plan pédagogique (synthesis_mode: ai_grounded) ancré sur ${sourceHint}. Aucune leçon ne sera considérée comme vérifiée tant que les sources ne sont pas attachées.`,
    sourceLabel: "Synthèse IA sourcée (proposition)",
    doiOrId: `COURSE-DRAFT-${Date.now()}`,
    statusNote: "Proposition à explorer · non vérifiée",
    onlineVerified: false,
  });

  return {
    proposals,
    mode: usedOnline ? "crossref" : "offline_fallback",
  };
}

/**
 * Construit un brouillon de dossier long à partir d'une proposition d'exploration,
 * honnêtement marqué indexe_non_recoupe + non_effectue.
 */
export function buildDraftDossierFromProposal(
  proposal: OnlineProposal,
  poleId: string,
): { dossier: LongDossier; source: SourceRef } {
  const now = new Date().toISOString();
  const slug = proposal.doiOrId.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28);
  const sourceId = `src-prop-${slug}-${Date.now()}`;
  const dossierId = `dl-prop-${slug}-${Date.now()}`;

  const source: SourceRef = {
    id: sourceId,
    doi_or_id: proposal.doiOrId,
    title: proposal.title,
    source_name: proposal.sourceLabel,
    document_family: "etude_revue",
    document_nature: "signal_precoce",
    url: proposal.url ?? "https://example.org/proposition-a-verifier",
    published_at: now.slice(0, 10),
    accessed_at: now,
  };

  const dossier: LongDossier = {
    id: dossierId,
    drawer: "dossier_long",
    title: proposal.title,
    topic_ids: [poleId],
    estimated_minutes: 10,
    scope: "Piste d'exploration ajoutée manuellement depuis la recherche niveau 2 ; périmètre à préciser après lecture des sources.",
    temporal_maturity: "a_chaud",
    is_preprint_or_controversy: true,
    document_nature: {
      nature: "signal_precoce",
      document_family: "etude_revue",
    },
    verification_state: {
      corroboration_status: "indexe_non_recoupe",
      textual_check_status: "non_effectue",
      unchecked_reason: "analyse_non_lancee",
      last_verified_at: null,
      correction_status: "aucun",
    },
    limits_box: {
      compact_summary: "Proposition non vérifiée issue de l'exploration à la demande ; texte intégral non importé.",
      items: [
        {
          kind: "zone_grise",
          summary: proposal.summary,
          source_ids: [sourceId],
        },
      ],
    },
    chapters: [
      {
        id: `ch-${dossierId}-01`,
        order: 1,
        title: "Piste à vérifier",
        paragraphs: [
          {
            id: `p-${dossierId}-01`,
            text: proposal.summary,
          },
        ],
      },
    ],
    source_ids: [sourceId],
    conflict_ids: [],
  };

  return { dossier, source };
}

/**
 * Construit un brouillon de parcours de cours ai_grounded à partir d'une proposition.
 */
export function buildDraftCourseFromProposal(
  proposal: OnlineProposal,
  poleId: string,
  fallbackSourceIds: string[],
): { course: Course; lesson: CourseLesson; source?: SourceRef } {
  const now = new Date().toISOString();
  const stamp = Date.now();
  const courseId = `course-prop-${stamp}`;
  const lessonId = `lesson-prop-${stamp}-01`;

  let extraSource: SourceRef | undefined;
  let refs = fallbackSourceIds.slice(0, 3);
  if (refs.length === 0) {
    extraSource = {
      id: `src-course-prop-${stamp}`,
      doi_or_id: proposal.doiOrId,
      title: proposal.title,
      source_name: proposal.sourceLabel,
      document_family: "archive_cours",
      document_nature: "signal_precoce",
      url: "https://example.org/parcours-a-sourcer",
      published_at: now.slice(0, 10),
      accessed_at: now,
    };
    refs = [extraSource.id];
  }

  const course: Course = {
    id: courseId,
    title: proposal.title,
    topic_ids: [poleId],
    synthesis_mode: "ai_grounded",
    reference_source_ids: refs.length >= 3 ? refs : undefined,
    identity_card: {
      scope: "Ébauche de parcours générée depuis l'exploration à la demande ; à compléter avec 3 à 5 sources de référence.",
      dominant_tradition: "Synthèse pédagogique IA sourcée (non encore validée).",
      acknowledged_blind_spots: [
        "Plan initial non encore vérifié sur les textes intégraux des sources.",
      ],
    },
    lesson_ids: [lessonId],
  };

  const lesson: CourseLesson = {
    id: lessonId,
    drawer: "parcours_cours",
    course_id: courseId,
    sequence_order: 1,
    title: "Cadrage initial et questions à vérifier",
    estimated_minutes: 5,
    recommended_prerequisite_ids: [],
    chapter_framing_note: null,
    synthesis_mode: "ai_grounded",
    source_refs: refs,
    is_preprint_or_controversy: false,
    document_nature: {
      nature: "signal_precoce",
      document_family: "archive_cours",
    },
    verification_state: {
      corroboration_status: "indexe_non_recoupe",
      textual_check_status: "non_effectue",
      unchecked_reason: "analyse_non_lancee",
      last_verified_at: null,
      correction_status: "aucun",
    },
    limits_box: {
      compact_summary: "Ébauche non vérifiée : attachez 3 à 5 sources primaires avant d'étudier ce parcours.",
      items: [
        {
          kind: "zone_grise",
          summary: proposal.summary,
          source_ids: refs,
        },
      ],
    },
    paragraphs: [
      {
        id: `p-${lessonId}-01`,
        text: proposal.summary,
      },
    ],
    source_ids: refs,
    conflict_ids: [],
  };

  return { course, lesson, source: extraSource };
}
