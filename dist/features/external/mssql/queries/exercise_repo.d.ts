export interface ExerciseRecord {
    activityID: string;
    userUUID: string;
    categoryID: number;
    duration_ms: number;
    caloriesBurned: number;
    registeredAt: Date;
    distance: number;
    avgPace: number;
    elevationGain: number;
    avgCadence: number;
    heartRate: number | null;
    steps: number | null;
    avgSteps: number | null;
    speed: number | null;
    avgSpeed: number | null;
    avgElevationGain: number | null;
}
export default class ExerciseRepo {
    save(data: ExerciseRecord): Promise<boolean>;
    getByUser(userUUID: string): Promise<Record<string, unknown>[]>;
    delete(activityID: string, userUUID: string): Promise<boolean>;
}
//# sourceMappingURL=exercise_repo.d.ts.map