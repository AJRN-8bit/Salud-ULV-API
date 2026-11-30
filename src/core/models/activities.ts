// UC-402: una actividad física individual enviada por la app.
export type ActivityType = "walk" | "running" | "cycling";

export const ACTIVITY_TYPES: readonly ActivityType[] = ["walk", "running", "cycling"];

export interface IActivity {
  readonly activityID: string;
  readonly userUUID: string;
  /** ISO 8601 con desfase, la hora local del teléfono. */
  readonly registeredAt: string;
  readonly durationMs: number;
  readonly caloriesBurned: number;
  /** Metros. */
  readonly distance: number;
  readonly avgPace: number;
  readonly elevationGain: number;
  readonly avgCadence: number;
  readonly heartRate: number | null;
  readonly steps?: number;
  readonly avgSteps?: number;
  readonly recordingMode?: "manual" | "automatic";
  /** m/s */
  readonly speed?: number;
  readonly avgSpeed?: number;
  readonly avgElevationGain?: number;
}

// Los mismos topes con los que la app filtra el GPS (m/s). El margen evita
// rechazar por redondeos o por la distancia estimada con pasos.
const MAXIMUM_SPEED: Record<ActivityType, number> = { walk: 3.2, running: 8.5, cycling: 22 };
const SPEED_MARGIN = 1.1;

export function hasPlausibleSpeed(type: ActivityType, activity: IActivity): boolean {
  if (activity.distance === 0) return true;
  if (activity.durationMs <= 0) return false;
  const average = activity.distance / (activity.durationMs / 1000);
  return average <= MAXIMUM_SPEED[type] * SPEED_MARGIN;
}
