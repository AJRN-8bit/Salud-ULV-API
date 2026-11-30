export type ActivityType = "walk" | "running" | "cycling";
export declare const ACTIVITY_TYPES: readonly ActivityType[];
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
export declare function hasPlausibleSpeed(type: ActivityType, activity: IActivity): boolean;
//# sourceMappingURL=activities.d.ts.map