import type { ActivityType } from "./activities.ts";
import type { IGroupImageRef } from "./groupImage.ts";
import type { IUser } from "./user.ts";

export type { ActivityType };

// UC-401 (cambios):
//  • IGroup/Group guardan su lugar en el árbol (padre, tipo de miembro, nivel y
//    si admite integrantes).
//  • Nuevos: grupos de actividad, integrantes con su actividad de la última
//    semana enviada y lo que ve cada persona de sus dos grupos.

export interface IGroupPosition {
    readonly parentGroupID?: number | null | undefined;
    readonly typeID?: number | undefined;
    readonly levelName?: string | undefined;
    readonly isJoinable?: boolean | undefined;
}

export interface IGroup extends IGroupPosition {
    readonly groupID?: number | undefined;
    readonly name?: string;
    readonly description?: string;
    // readonly building?: string | undefined;
    readonly members?: IUser[] | undefined;
}

export class Group implements IGroup {
    readonly groupID?: number | undefined;
    readonly name?: string;
    readonly description?: string;
    // readonly building?: string;
    readonly members?: IUser[];
    readonly parentGroupID?: number | null | undefined;
    readonly typeID?: number | undefined;
    readonly levelName?: string | undefined;
    readonly isJoinable?: boolean | undefined;

    constructor(
        name: string,
        description: string,
        // building: string,
        members: IUser[] = [],
        groupID?: number,
        position: IGroupPosition = {},
    ) {
        this.name = name;
        this.description = description;
        // this.building = building;
        this.members = members;
        this.groupID = groupID;
        this.parentGroupID = position.parentGroupID;
        this.typeID = position.typeID;
        this.levelName = position.levelName;
        this.isJoinable = position.isJoinable;
    }
}


export interface IActivityGroup {
    readonly activityGroupID: number;
    readonly name: string;
    readonly description: string;
    readonly activityType: ActivityType;
}

// UC-402: cifras de la semana y del mes en curso de cada integrante, y el total
// diario del grupo para las gráficas.
export interface IFigures {
    /** null: la actividad no cuenta pasos (running, ciclismo). */
    readonly steps: number | null;
    /** Metros. */
    readonly distance: number;
}

/** null: sin registros en ese periodo. UC-402: se agregó el año en curso. */
export type IMemberTotals = Partial<Record<ActivityType, { week: IFigures | null; month: IFigures | null; year: IFigures | null }>>;

// Rediseño de la gráfica: tiempo y calorías. De cada integrante solo se usan
// para sumar; la API responde la suma del grupo y la de quien consulta.
export interface IEffort {
    readonly durationMs: number;
    readonly calories: number;
}

export type IMemberEffort = Partial<Record<ActivityType, { week: IEffort; month: IEffort; year: IEffort }>>;

export interface IGroupMember extends IUser {
    readonly totals: IMemberTotals;
    readonly effort?: IMemberEffort;
}

export interface IPeriod {
    /** AAAA-MM-DD */
    readonly start: string;
    readonly end: string;
}

export interface IProgressDay extends IFigures {
    readonly date: string;
}

export interface IRoster {
    readonly week: IPeriod;
    readonly month: IPeriod;
    readonly year: IPeriod;
    readonly types: readonly ActivityType[];
    readonly members: IGroupMember[];
    /** Total por día de la semana y el mes. */
    readonly series: Partial<Record<ActivityType, IProgressDay[]>>;
    /** Total por mes del año; `date` es el día 1 de cada mes. */
    readonly monthlySeries: Partial<Record<ActivityType, IProgressDay[]>>;
}

export interface IGroupDetail {
    readonly group: IGroup;
    /** UC-403: la imagen que le toca; solo en "mis grupos". */
    readonly image?: IGroupImageRef | null;
    /** Nombres de los grupos superiores, de la raíz hacia abajo. */
    readonly path: string[];
    readonly roster: IRoster;
}

export interface IActivityGroupDetail {
    readonly group: IActivityGroup;
    readonly image?: IGroupImageRef | null;
    readonly roster: IRoster;
}

export interface IMyGroups {
    readonly group: IGroupDetail | null;
    readonly activityGroup: IActivityGroupDetail | null;
}
