import type { ActivityType } from "../../../models/activities.ts";
import type { IMemberEffort, IPeriod, IProgressDay, IMemberTotals } from "../../../models/groups.ts";
export interface IPeriods {
    week: IPeriod;
    month: IPeriod;
    year: IPeriod;
}
export declare function currentPeriods(today: string): IPeriods;
export interface IActivityDay {
    userUUID: string;
    type: ActivityType;
    date: string;
    distance: number;
    steps: number;
    durationMs: number;
    calories: number;
}
export declare function memberTotals(userUUID: string, rows: IActivityDay[], types: readonly ActivityType[], periods: IPeriods): IMemberTotals;
/** Tiempo y calorías de una persona en la semana, el mes y el año, por actividad. */
export declare function memberEffort(userUUID: string, rows: IActivityDay[], types: readonly ActivityType[], periods: IPeriods): IMemberEffort;
/** Total del grupo por día (para las gráficas); sin datos de cada persona. */
export declare function groupSeries(rows: IActivityDay[], types: readonly ActivityType[]): Partial<Record<ActivityType, IProgressDay[]>>;
/** Lo que va en las series: por día (semana y mes) y por mes (año). */
export declare function progressSeries(rows: IActivityDay[], types: readonly ActivityType[], { week, month, year }: IPeriods): {
    series: Partial<Record<ActivityType, IProgressDay[]>>;
    monthlySeries: Partial<Record<ActivityType, IProgressDay[]>>;
};
//# sourceMappingURL=progressPeriods.d.ts.map