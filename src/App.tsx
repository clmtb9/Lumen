import { useEffect, useState } from "react";
import { Navigation } from "./components/Navigation";
import { ReaderView } from "./components/ReaderView";
import { SearchModal } from "./components/SearchModal";
import { syncTargetedSnapshots } from "./domain/archiving";
import { computeDailyFlashBatch, getTodayDateKey } from "./domain/dailyRotation";
import {
  exportFullBundleJson,
  exportItemToJson,
  exportItemToMarkdown,
  triggerFileDownload,
} from "./domain/exportImport";
import {
  mergeEditorialFeed,
  type EditorialFeedPayload,
  type MergeSummary,
} from "./domain/mergeEditorial";
import {
  buildDraftCourseFromProposal,
  buildDraftDossierFromProposal,
  type OnlineProposal,
} from "./domain/search";
import type {
  ActiveTab,
  DailyFlashState,
  DrawerKind,
  FocusPriority,
  LessonStatus,
  LumenBundle,
  LumenItem,
  PersonalHighlight,
  PersonalHighlightColor,
  PersonalNote,
  ThemeMode,
  UserItemState,
} from "./domain/types";
import {
  APP_SCHEMA_VERSION,
  addPersonalHighlight,
  deletePersonalHighlight,
  deletePersonalNote,
  importFullBundle,
  loadAppState,
  resetToSeed,
  saveCourseEnrollment,
  saveDailyFlashState,
  saveEditorialMerge,
  savePersonalNote,
  savePolePreference,
  saveSourceSnapshots,
  saveTopicFocusPriority,
  saveUserItemState,
  setThemePreference,
} from "./storage/db";
import { CoursesView } from "./views/CoursesView";
import { DigestFlashView } from "./views/DigestFlashView";
import { DossiersView } from "./views/DossiersView";
import { LibrarySettingsView } from "./views/LibrarySettingsView";
import { UpdatesView } from "./views/UpdatesView";

interface OpenTarget {
  drawer: DrawerKind;
  id: string;
}

function makeDefaultState(drawer: DrawerKind, id: string): UserItemState {
  return {
    target_drawer: drawer,
    target_id: id,
    is_saved: false,
    needs_review: false,
    reading_progress: null,
    lesson_status: drawer === "parcours_cours" ? "en_cours" : null,
    light_reminder_dismissed_at: null,
  };
}

function tabForDrawer(drawer: DrawerKind): ActiveTab {
  if (drawer === "digest_flash") return "flash";
  if (drawer === "dossier_long") return "dossiers";
  return "cours";
}

export function App() {
  const [bundle, setBundle] = useState<LumenBundle | null>(null);
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [schemaVersion, setSchemaVersion] = useState<string>(APP_SCHEMA_VERSION);
  const [topicFocusOverrides, setTopicFocusOverrides] = useState<Record<string, FocusPriority>>({});
  const [dailyFlashState, setDailyFlashState] = useState<DailyFlashState | null>(null);
  const [showAllFlashes, setShowAllFlashes] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("flash");
  const [courseViewMode, setCourseViewMode] = useState<"sequence" | "map">("sequence");
  const [openTarget, setOpenTarget] = useState<OpenTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    void loadAppState().then((loaded) => {
      setBundle(loaded.bundle);
      setTheme(loaded.theme);
      setTopicFocusOverrides(loaded.topicFocusOverrides);
      setSchemaVersion(loaded.schemaVersion);

      const todayKey = getTodayDateKey();
      const batch = computeDailyFlashBatch(
        loaded.bundle,
        loaded.bundle.digest_flashes,
        loaded.dailyFlashState,
        todayKey,
        3,
        false,
      );
      setDailyFlashState(batch.state);
      void saveDailyFlashState(batch.state);
    });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!bundle) {
    return (
      <main className="main-content">
        <p className="subtle-note">Chargement de la bibliothèque locale…</p>
      </main>
    );
  }

  const todayKey = getTodayDateKey();
  const dailyBatch = computeDailyFlashBatch(
    bundle,
    bundle.digest_flashes,
    dailyFlashState,
    todayKey,
    3,
    false,
  );

  const criticalUpdateCount = bundle.update_events.filter(
    (ev) => ev.channel === "updates_tab",
  ).length;

  function findOpenItem(): LumenItem | null {
    if (!openTarget || !bundle) return null;
    if (openTarget.drawer === "digest_flash") {
      return bundle.digest_flashes.find((i) => i.id === openTarget.id) ?? null;
    }
    if (openTarget.drawer === "dossier_long") {
      return bundle.long_dossiers.find((i) => i.id === openTarget.id) ?? null;
    }
    return bundle.course_lessons.find((i) => i.id === openTarget.id) ?? null;
  }

  async function syncAndPersistSnapshots(nextBundle: LumenBundle): Promise<LumenBundle> {
    const { snapshots, created } = syncTargetedSnapshots({
      digest_flashes: nextBundle.digest_flashes,
      long_dossiers: nextBundle.long_dossiers,
      course_lessons: nextBundle.course_lessons,
      sources: nextBundle.sources,
      existingSnapshots: nextBundle.source_snapshots,
      userItemStates: nextBundle.user_item_states,
      personalHighlights: nextBundle.personal_highlights,
      personalNotes: nextBundle.personal_notes,
      enrollments: nextBundle.user_course_enrollments,
    });
    if (created.length > 0) {
      await saveSourceSnapshots(snapshots);
      return { ...nextBundle, source_snapshots: snapshots };
    }
    return nextBundle;
  }

  async function upsertItemState(
    drawer: DrawerKind,
    id: string,
    updater: (current: UserItemState) => UserItemState,
  ) {
    if (!bundle) return;
    const current =
      bundle.user_item_states.find(
        (s) => s.target_drawer === drawer && s.target_id === id,
      ) ?? makeDefaultState(drawer, id);
    const updated = updater(current);
    const nextStates = [
      ...bundle.user_item_states.filter(
        (s) => !(s.target_drawer === drawer && s.target_id === id),
      ),
      updated,
    ];
    await saveUserItemState(updated);
    const nextBundle = await syncAndPersistSnapshots({
      ...bundle,
      user_item_states: nextStates,
    });
    setBundle(nextBundle);
  }

  function handleSelectTab(tab: ActiveTab) {
    setActiveTab(tab);
    setOpenTarget(null);
  }

  function handleOpenItem(drawer: DrawerKind, id: string) {
    setActiveTab(tabForDrawer(drawer));
    setOpenTarget({ drawer, id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleToggleTheme() {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    setTheme(next);
    await setThemePreference(next);
  }

  async function handleRenewDailyBatch() {
    if (!bundle) return;
    const next = computeDailyFlashBatch(
      bundle,
      bundle.digest_flashes,
      dailyFlashState,
      todayKey,
      3,
      true,
    );
    setDailyFlashState(next.state);
    setShowAllFlashes(false);
    await saveDailyFlashState(next.state);
    setToast(
      `Lot du jour renouvelé (${next.protectedIds.length} fiche(s) protégée(s) conservée(s)).`,
    );
  }

  async function handleSetTopicFocus(topicId: string, priority: FocusPriority) {
    const next = { ...topicFocusOverrides, [topicId]: priority };
    setTopicFocusOverrides(next);
    await saveTopicFocusPriority(topicId, priority);
    setToast("Priorité de thème enregistrée dans lumen_v1.");
  }

  async function handleAddDraftFromProposal(proposal: OnlineProposal) {
    if (!bundle) return;
    const defaultPole = bundle.topics.find((t) => t.is_pole)?.id ?? "topic-ecologie";

    if (proposal.kind === "course_outline") {
      const { course, lesson, source } = buildDraftCourseFromProposal(
        proposal,
        defaultPole,
        bundle.sources.slice(0, 3).map((s) => s.id),
      );
      const nextBundle: LumenBundle = {
        ...bundle,
        sources: source ? [...bundle.sources, source] : bundle.sources,
        courses: [course, ...bundle.courses],
        course_lessons: [lesson, ...bundle.course_lessons],
      };
      await saveEditorialMerge(nextBundle);
      setBundle(nextBundle);
      setActiveTab("cours");
      setToast("Brouillon de parcours ai_grounded ajouté (non vérifié).");
      return;
    }

    const { dossier, source } = buildDraftDossierFromProposal(proposal, defaultPole);
    const nextBundle: LumenBundle = {
      ...bundle,
      sources: [...bundle.sources, source],
      long_dossiers: [dossier, ...bundle.long_dossiers],
    };
    await saveEditorialMerge(nextBundle);
    setBundle(nextBundle);
    handleOpenItem("dossier_long", dossier.id);
    setToast("Piste de dossier ajoutée (contrôle textuel non effectué).");
  }

  async function handleCreatePersonalAnnotation(
    item: LumenItem,
    params: {
      paragraphId: string;
      exactQuote: string;
      startOffset: number;
      endOffset: number;
      color: PersonalHighlightColor;
      noteBody: string;
    },
  ) {
    if (!bundle) return;
    const now = new Date().toISOString();
    const highlight: PersonalHighlight = {
      id: `ph-${Date.now()}`,
      target_drawer: item.drawer,
      target_id: item.id,
      anchor: {
        paragraph_id: params.paragraphId,
        exact_quote: params.exactQuote,
        start_offset: params.startOffset,
        end_offset: params.endOffset,
      },
      color: params.color,
      created_at: now,
      updated_at: now,
    };
    await addPersonalHighlight(highlight);
    let nextNotes = bundle.personal_notes;
    if (params.noteBody) {
      const note: PersonalNote = {
        id: `pn-${Date.now() + 1}`,
        target_drawer: item.drawer,
        target_id: item.id,
        highlight_id: highlight.id,
        body_markdown: params.noteBody,
        created_at: now,
        updated_at: now,
      };
      await savePersonalNote(note);
      nextNotes = [...nextNotes, note];
    }

    const synced = await syncAndPersistSnapshots({
      ...bundle,
      personal_highlights: [...bundle.personal_highlights, highlight],
      personal_notes: nextNotes,
    });
    setBundle(synced);
    setToast("Surlignage personnel enregistré (archive ciblée vérifiée).");
  }

  async function handleAddFreeNote(item: LumenItem, body: string) {
    if (!bundle) return;
    const now = new Date().toISOString();
    const note: PersonalNote = {
      id: `pn-${Date.now()}`,
      target_drawer: item.drawer,
      target_id: item.id,
      highlight_id: null,
      body_markdown: body,
      created_at: now,
      updated_at: now,
    };
    await savePersonalNote(note);
    const synced = await syncAndPersistSnapshots({
      ...bundle,
      personal_notes: [...bundle.personal_notes, note],
    });
    setBundle(synced);
    setToast("Note personnelle enregistrée.");
  }

  async function handleDeleteHighlight(id: string) {
    if (!bundle) return;
    await deletePersonalHighlight(id);
    setBundle({
      ...bundle,
      personal_highlights: bundle.personal_highlights.filter((h) => h.id !== id),
    });
    setToast("Surlignage supprimé.");
  }

  async function handleDeleteNote(id: string) {
    if (!bundle) return;
    await deletePersonalNote(id);
    setBundle({
      ...bundle,
      personal_notes: bundle.personal_notes.filter((n) => n.id !== id),
    });
    setToast("Note supprimée.");
  }

  async function handleToggleFollowCourse(courseId: string) {
    if (!bundle) return;
    const existing = bundle.user_course_enrollments.find((e) => e.course_id === courseId);
    const nextEnrollment = {
      course_id: courseId,
      is_followed: !(existing?.is_followed ?? false),
      enrolled_at: existing?.enrolled_at ?? new Date().toISOString(),
    };
    await saveCourseEnrollment(nextEnrollment);
    const nextEnrollments = [
      ...bundle.user_course_enrollments.filter((e) => e.course_id !== courseId),
      nextEnrollment,
    ];
    const synced = await syncAndPersistSnapshots({
      ...bundle,
      user_course_enrollments: nextEnrollments,
    });
    setBundle(synced);
    setToast(
      nextEnrollment.is_followed
        ? "Parcours suivi (archivage ciblé actif)."
        : "Suivi du parcours désactivé.",
    );
  }

  async function handleTogglePolePreprints(poleId: string, show: boolean) {
    if (!bundle) return;
    const pref = { pole_id: poleId, show_preprints_and_controversies: show };
    await savePolePreference(pref);
    const nextPrefs = [
      ...bundle.pole_preferences.filter((p) => p.pole_id !== poleId),
      pref,
    ];
    setBundle({ ...bundle, pole_preferences: nextPrefs });
    setToast("Préférence de pôle mise à jour.");
  }

  async function handleImportBundle(nextBundle: LumenBundle) {
    await importFullBundle(nextBundle);
    setBundle(nextBundle);
    setOpenTarget(null);
    setToast("Données importées localement (schéma v1.1.0).");
  }

  async function handleMergeEditorialFeed(
    feed: EditorialFeedPayload,
  ): Promise<MergeSummary> {
    if (!bundle) {
      throw new Error("Bibliothèque locale non initialisée.");
    }
    const { bundle: merged, summary } = mergeEditorialFeed(bundle, feed);
    await saveEditorialMerge(merged);
    setBundle(merged);
    // Mettre en avant les nouvelles fiches du lot fusionné sans écraser les protégées
    const nextBatch = computeDailyFlashBatch(
      merged,
      merged.digest_flashes,
      dailyFlashState,
      todayKey,
      Math.max(3, merged.digest_flashes.length),
      false,
    );
    setDailyFlashState(nextBatch.state);
    void saveDailyFlashState(nextBatch.state);
    setToast("Lot éditorial fusionné (données personnelles préservées).");
    return summary;
  }

  async function handleResetSeed() {
    const fresh = await resetToSeed();
    setBundle(fresh);
    setTopicFocusOverrides({});
    setDailyFlashState(null);
    setShowAllFlashes(false);
    setOpenTarget(null);
    setToast("Données témoins v1.1 restaurées.");
  }

  const openItem = findOpenItem();

  return (
    <div className="app-shell">
      <Navigation
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setSearchOpen(true)}
        criticalUpdateCount={criticalUpdateCount}
        theme={theme}
        onToggleTheme={() => void handleToggleTheme()}
        isOnline={isOnline}
      />

      <main className="main-content">
        {openItem ? (
          <ReaderView
            bundle={bundle}
            item={openItem}
            onBack={() => setOpenTarget(null)}
            onToggleSave={() =>
              void upsertItemState(openItem.drawer, openItem.id, (cur) => ({
                ...cur,
                is_saved: !cur.is_saved,
              })).then(() => setToast("Statut de sauvegarde mis à jour."))
            }
            onToggleNeedsReview={() =>
              void upsertItemState(openItem.drawer, openItem.id, (cur) => ({
                ...cur,
                needs_review: !cur.needs_review,
                light_reminder_dismissed_at: !cur.needs_review
                  ? null
                  : cur.light_reminder_dismissed_at,
              }))
            }
            onDismissReminder={() =>
              void upsertItemState(openItem.drawer, openItem.id, (cur) => ({
                ...cur,
                light_reminder_dismissed_at: new Date().toISOString(),
              }))
            }
            onSetLessonStatus={(status: LessonStatus) =>
              void upsertItemState(openItem.drawer, openItem.id, (cur) => ({
                ...cur,
                lesson_status: status,
                needs_review: status === "a_revoir",
                light_reminder_dismissed_at:
                  status === "a_revoir" ? null : cur.light_reminder_dismissed_at,
              }))
            }
            onSetReadingProgress={(chapterId, paragraphId, ratio) =>
              void upsertItemState(openItem.drawer, openItem.id, (cur) => ({
                ...cur,
                reading_progress: {
                  chapter_id: chapterId,
                  paragraph_id: paragraphId,
                  local_progress_ratio: ratio,
                },
              })).then(() => setToast("Position de reprise enregistrée."))
            }
            onCreatePersonalAnnotation={(params) =>
              void handleCreatePersonalAnnotation(openItem, params)
            }
            onAddFreeNote={(body) => void handleAddFreeNote(openItem, body)}
            onDeleteHighlight={(id) => void handleDeleteHighlight(id)}
            onDeleteNote={(id) => void handleDeleteNote(id)}
            onExportJson={() => {
              const payload = exportItemToJson(bundle, openItem.drawer, openItem.id);
              triggerFileDownload(
                JSON.stringify(payload, null, 2),
                `lumen-${openItem.id}.json`,
                "application/json",
              );
              setToast("Export JSON téléchargé.");
            }}
            onExportMarkdown={() => {
              const md = exportItemToMarkdown(bundle, openItem.drawer, openItem.id);
              triggerFileDownload(
                md,
                `lumen-${openItem.id}.md`,
                "text/markdown;charset=utf-8",
              );
              setToast("Export Markdown téléchargé.");
            }}
          />
        ) : activeTab === "flash" ? (
          <DigestFlashView
            bundle={bundle}
            visibleFlashes={dailyBatch.visibleFlashes}
            protectedIds={dailyBatch.protectedIds}
            hiddenCount={dailyBatch.hiddenCount}
            dateKey={todayKey}
            showAll={showAllFlashes}
            onShowAllToggle={() => setShowAllFlashes((prev) => !prev)}
            onRenewBatch={() => void handleRenewDailyBatch()}
            onOpenItem={(id) => handleOpenItem("digest_flash", id)}
          />
        ) : activeTab === "dossiers" ? (
          <DossiersView
            bundle={bundle}
            topicFocusOverrides={topicFocusOverrides}
            onOpenItem={(id) => handleOpenItem("dossier_long", id)}
          />
        ) : activeTab === "cours" ? (
          <CoursesView
            bundle={bundle}
            topicFocusOverrides={topicFocusOverrides}
            viewMode={courseViewMode}
            onChangeViewMode={setCourseViewMode}
            onOpenLesson={(id) => handleOpenItem("parcours_cours", id)}
            onToggleFollowCourse={(courseId) => void handleToggleFollowCourse(courseId)}
          />
        ) : activeTab === "updates" ? (
          <UpdatesView bundle={bundle} onOpenItem={handleOpenItem} />
        ) : (
          <LibrarySettingsView
            bundle={bundle}
            schemaVersion={schemaVersion}
            topicFocusOverrides={topicFocusOverrides}
            onSetTopicFocus={(topicId, priority) =>
              void handleSetTopicFocus(topicId, priority)
            }
            onTogglePolePreprints={(poleId, show) =>
              void handleTogglePolePreprints(poleId, show)
            }
            onExportFullJson={() => {
              triggerFileDownload(
                exportFullBundleJson(bundle),
                "lumen-backup-v1.1.json",
                "application/json",
              );
              setToast("Sauvegarde JSON complète téléchargée.");
            }}
            onImportBundle={(next) => void handleImportBundle(next)}
            onMergeEditorialFeed={handleMergeEditorialFeed}
            onResetSeed={() => void handleResetSeed()}
            onOpenItem={handleOpenItem}
          />
        )}
      </main>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        bundle={bundle}
        isOnline={isOnline}
        onOpenItem={handleOpenItem}
        onAddDraftFromProposal={(prop) => void handleAddDraftFromProposal(prop)}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
