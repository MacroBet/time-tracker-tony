import type { Commissioning, Level } from "./commissioning";
import type { Task } from "./domain";
import type { SourceProgrammeIndex } from "./programme-source";
import {
  buildActivityDocumentScope,
  type ActivityStepProgress,
} from "./project-reports";
import {
  buildTagDocumentIndex,
  sumTagDocumentCounts,
  type TagDocumentCounts,
} from "./tag-document-progress";

export type ScheduleDocumentProgress = TagDocumentCounts & {
  tagCount: number;
  tag?: { assetId: string; level: Level };
};
export type ScheduleActivityProgress = ActivityStepProgress & {
  documents?: ScheduleDocumentProgress;
};

/** Reuse the same document outcomes as Assets and Reports for verified Schedule links. */
export function buildScheduleDocumentProgress(
  state: Commissioning,
  tasks: Task[],
  sourceIndex?: SourceProgrammeIndex,
): (activityId: string) => ScheduleDocumentProgress | undefined {
  if (
    !Object.values(state.config.documentRequirements ?? {}).some(
      (items) => items?.length,
    )
  )
    return () => undefined;
  const scopeFor = buildActivityDocumentScope(state, tasks, sourceIndex);
  const index = buildTagDocumentIndex(state);
  const assets = new Map(state.assets.map((asset) => [asset.id, asset]));

  return (activityId) => {
    const seen = new Map<string, Set<Level>>();
    for (const { assetId, level } of scopeFor(activityId)) {
      const levels = seen.get(assetId) ?? new Set<Level>();
      for (const candidate of level
        ? [level]
        : (assets.get(assetId)?.levels ?? []))
        levels.add(candidate);
      seen.set(assetId, levels);
    }

    const tags = [...seen].flatMap(([assetId, levels]) =>
      [...levels].flatMap((level) => {
        const progress = index.forTag(assetId, level);
        return progress ? [progress] : [];
      }),
    );
    if (!tags.length) return undefined;
    return {
      ...sumTagDocumentCounts(tags),
      tagCount: tags.length,
      tag:
        tags.length === 1
          ? { assetId: tags[0].assetId, level: tags[0].level }
          : undefined,
    };
  };
}
