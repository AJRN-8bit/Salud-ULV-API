import { Group, type ActivityType, type IEffort, type IActivityGroup, type IActivityGroupDetail, type IGroup, type IGroupDetail } from "../../core/models/groups.ts";
import { UserDTO } from "./userDTO.ts";
export declare class GroupDTO {
    groupID: number | undefined;
    name: string;
    description: string;
    members: UserDTO[];
    parentGroupID: number | null | undefined;
    typeID: number | undefined;
    levelName: string | undefined;
    isJoinable: boolean | undefined;
    constructor(data: GroupDTO);
    static fromDomain(group: IGroup): GroupDTO;
    static fromMap(row: Record<string, any>): GroupDTO;
    static fromJson(json: Record<string, any>): GroupDTO;
    toDomain(): Group;
    toJson(): Record<string, any>;
}
export declare function activityGroupToJson(group: IActivityGroup): {
    activityGroupID: number;
    name: string;
    description: string;
    activityType: ActivityType;
};
export declare function groupDetailToJson(detail: IGroupDetail, includeAccount: boolean, viewer?: string): {
    effort: {
        [k: string]: {
            week: {
                group: IEffort;
                mine: IEffort;
            };
            month: {
                group: IEffort;
                mine: IEffort;
            };
            year: {
                group: IEffort;
                mine: IEffort;
            };
        };
    };
    week: import("../../core/models/groups.ts").IPeriod;
    month: import("../../core/models/groups.ts").IPeriod;
    year: import("../../core/models/groups.ts").IPeriod;
    types: readonly ActivityType[];
    series: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    monthlySeries: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    members: ({
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
    } | {
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
        userUUID: string | undefined;
        userCode: string | undefined;
        email: string | undefined;
        createdAt: string | undefined;
    })[];
    image?: never;
    groupID: number | undefined;
    name: string | undefined;
    description: string | undefined;
    levelName: string;
    path: string[];
} | {
    effort: {
        [k: string]: {
            week: {
                group: IEffort;
                mine: IEffort;
            };
            month: {
                group: IEffort;
                mine: IEffort;
            };
            year: {
                group: IEffort;
                mine: IEffort;
            };
        };
    };
    week: import("../../core/models/groups.ts").IPeriod;
    month: import("../../core/models/groups.ts").IPeriod;
    year: import("../../core/models/groups.ts").IPeriod;
    types: readonly ActivityType[];
    series: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    monthlySeries: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    members: ({
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
    } | {
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
        userUUID: string | undefined;
        userCode: string | undefined;
        email: string | undefined;
        createdAt: string | undefined;
    })[];
    image: {
        id: number;
        version: string;
    } | null;
    groupID: number | undefined;
    name: string | undefined;
    description: string | undefined;
    levelName: string;
    path: string[];
};
export declare function activityGroupDetailToJson(detail: IActivityGroupDetail, includeAccount: boolean, viewer?: string): {
    effort: {
        [k: string]: {
            week: {
                group: IEffort;
                mine: IEffort;
            };
            month: {
                group: IEffort;
                mine: IEffort;
            };
            year: {
                group: IEffort;
                mine: IEffort;
            };
        };
    };
    week: import("../../core/models/groups.ts").IPeriod;
    month: import("../../core/models/groups.ts").IPeriod;
    year: import("../../core/models/groups.ts").IPeriod;
    types: readonly ActivityType[];
    series: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    monthlySeries: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    members: ({
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
    } | {
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
        userUUID: string | undefined;
        userCode: string | undefined;
        email: string | undefined;
        createdAt: string | undefined;
    })[];
    image?: never;
    activityGroupID: number;
    name: string;
    description: string;
    activityType: ActivityType;
} | {
    effort: {
        [k: string]: {
            week: {
                group: IEffort;
                mine: IEffort;
            };
            month: {
                group: IEffort;
                mine: IEffort;
            };
            year: {
                group: IEffort;
                mine: IEffort;
            };
        };
    };
    week: import("../../core/models/groups.ts").IPeriod;
    month: import("../../core/models/groups.ts").IPeriod;
    year: import("../../core/models/groups.ts").IPeriod;
    types: readonly ActivityType[];
    series: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    monthlySeries: Partial<Record<ActivityType, import("../../core/models/groups.ts").IProgressDay[]>>;
    members: ({
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
    } | {
        firstname: string;
        surname: string;
        lastname: string;
        isMe: boolean;
        totals: Partial<Record<ActivityType, {
            week: import("../../core/models/groups.ts").IFigures | null;
            month: import("../../core/models/groups.ts").IFigures | null;
            year: import("../../core/models/groups.ts").IFigures | null;
        }>>;
        userUUID: string | undefined;
        userCode: string | undefined;
        email: string | undefined;
        createdAt: string | undefined;
    })[];
    image: {
        id: number;
        version: string;
    } | null;
    activityGroupID: number;
    name: string;
    description: string;
    activityType: ActivityType;
};
//# sourceMappingURL=groupDTO.d.ts.map