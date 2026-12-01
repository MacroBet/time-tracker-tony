import type { CSSProperties } from "react";
import type { Level, ProjectConfig } from "@/lib/commissioning";
import styles from "./DashboardDelivery.module.css";

export function DashboardLevelLabel({
  level,
  presentation,
  compact = false,
}: {
  level: Level;
  presentation?: ProjectConfig["phasePresentation"];
  compact?: boolean;
}) {
  const stage = presentation?.[level];
  const label = stage?.label !== level ? stage?.label : undefined;
  return (
    <span className={styles.stageLabel} title={compact ? label : undefined}>
      <b
        className={styles.stageCode}
        style={
          stage?.color
            ? ({ "--stage": stage.color } as CSSProperties)
            : undefined
        }
      >
        {stage?.color && <i aria-hidden="true" />}
        {level}
      </b>
      {!compact && label && <span>{label}</span>}
    </span>
  );
}
