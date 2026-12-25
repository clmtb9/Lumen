import rawSeed from "../../schema/examples/sample_bundle.json";
import type { EditorialBundle, LumenBundle } from "../domain/types";

export const SEED_BUNDLE: LumenBundle = rawSeed as unknown as LumenBundle;

export function extractEditorialBundle(bundle: LumenBundle): EditorialBundle {
  return {
    schema_version: bundle.schema_version,
    generated_at: bundle.generated_at,
    topics: bundle.topics,
    sources: bundle.sources,
    source_conflicts: bundle.source_conflicts,
    digest_flashes: bundle.digest_flashes,
    long_dossiers: bundle.long_dossiers,
    courses: bundle.courses,
    course_lessons: bundle.course_lessons,
    system_annotations: bundle.system_annotations,
    update_events: bundle.update_events,
  };
}

export function composeFullBundle(
  editorial: EditorialBundle,
  personal: Pick<
    LumenBundle,
    | "pole_preferences"
    | "personal_highlights"
    | "personal_notes"
    | "user_item_states"
    | "user_course_enrollments"
    | "source_snapshots"
  >,
): LumenBundle {
  return {
    ...editorial,
    ...personal,
  };
}
