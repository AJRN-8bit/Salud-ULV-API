import {
    Group,
    type ActivityType,
    type IEffort,
    type IActivityGroup,
    type IActivityGroupDetail,
    type IGroup,
    type IGroupDetail,
    type IGroupMember,
    type IRoster,
} from "../../core/models/groups.ts";
import type { IGroupImageRef } from "../../core/models/groupImage.ts";
import { UserDTO } from "./userDTO.ts";

// UC-401 (cambios): GroupDTO incluye el lugar del grupo en el árbol; al final
// del archivo están las respuestas de "ver grupo" y de los grupos de actividad.

export class GroupDTO {
    groupID: number | undefined;
    name: string;
    description: string;
    // building: string;
    members: UserDTO[];
    parentGroupID: number | null | undefined;
    typeID: number | undefined;
    levelName: string | undefined;
    isJoinable: boolean | undefined;

    constructor(data: GroupDTO) {
        this.groupID = data.groupID;
        this.name = data.name;
        this.description = data.description;
        // this.building = data.building;
        this.members = data.members;
        this.parentGroupID = data.parentGroupID;
        this.typeID = data.typeID;
        this.levelName = data.levelName;
        this.isJoinable = data.isJoinable;
    }

    // ─── Domain (GroupModel) → DTO ───────────────────
    static fromDomain(group: IGroup): GroupDTO {
        return new GroupDTO({
            groupID: group.groupID,
            name: group.name!,
            description: group.description!,
            // building: group.building!,
            members: group.members?.map(user =>
                UserDTO.fromDomain(user)
            ) ?? [],
            parentGroupID: group.parentGroupID,
            typeID: group.typeID,
            levelName: group.levelName,
            isJoinable: group.isJoinable,
        } as GroupDTO);
    }

    // ─── Database row → DTO ─────────────────────────
    // Only converts group fields.
    static fromMap(row: Record<string, any>): GroupDTO {
        return new GroupDTO({
            groupID: row["GroupID"],
            name: row["Name"],
            description: row["Description"] ?? "",
            // building: row["Building"],
            parentGroupID: row["ParentGroupID"],
            typeID: row["TypeID"],
            levelName: row["LevelName"],
            isJoinable: row["IsJoinable"],
        } as GroupDTO);
    }

    // ─── JSON → DTO ─────────────────────────────────
    // Converts the users from JSON into UserDTOs.
    static fromJson(json: Record<string, any>): GroupDTO {
        return new GroupDTO({
            groupID: json["groupID"],
            name: json["name"],
            description: json["description"],
            // building: json["building"],
            members: json["members"]?.map((user: any) =>
                UserDTO.fromJson(user)
            ) ?? [],
        } as GroupDTO);
    }

    // ─── DTO → Domain (GroupModel) ──────────────────
    // Converts UserDTOs into domain Users.
    toDomain(): Group {
        return new Group(
            this.name,
            this.description,
            // this.building,
            this.members,
            this.groupID,
            {
                parentGroupID: this.parentGroupID,
                typeID: this.typeID,
                levelName: this.levelName,
                isJoinable: this.isJoinable,
            },
        );
    }

    // ─── DTO → JSON (API response) ──────────────────
    // Converts UserDTOs into JSON.
    toJson(): Record<string, any> {
        return {
            groupID: this.groupID,
            name: this.name,
            description: this.description,
            // building: this.building,
            members: this.members.map(user =>
                user.toJson()
            ),
            parentGroupID: this.parentGroupID ?? null,
            levelName: this.levelName ?? "",
            isJoinable: this.isJoinable ?? false,
        };
    }
}

// Un integrante visto por sus compañeros: solo nombre y actividad. El
// administrador además recibe los datos de la cuenta.
function memberToJson(member: IGroupMember, includeAccount: boolean, viewer?: string) {
    const visible = {
        firstname: member.firstname ?? "",
        surname: member.surname ?? "",
        lastname: member.lastname ?? "",
        isMe: viewer !== undefined && member.userUUID?.toLowerCase() === viewer.toLowerCase(),
        totals: member.totals,
    };
    if (!includeAccount) return visible;
    return {
        userUUID: member.userUUID,
        userCode: member.userCode,
        email: member.email,
        createdAt: member.createdAt?.toISOString(),
        ...visible,
    };
}

// UC-403: `image` dice de qué grupo viene la imagen y su versión; null si no hay.
function imageToJson(image: IGroupImageRef | null | undefined) {
    if (image === undefined) return {};
    return { image: image ? { id: image.id, version: image.version } : null };
}

export function activityGroupToJson(group: IActivityGroup) {
    return {
        activityGroupID: group.activityGroupID,
        name: group.name,
        description: group.description,
        activityType: group.activityType,
    };
}

// Tiempo y calorías salen sumados: del grupo y de quien consulta. Los de cada
// compañero no se envían.
function effortToJson(roster: IRoster, viewer?: string) {
    const add = (members: IGroupMember[], type: ActivityType, period: "week" | "month" | "year"): IEffort =>
        members.reduce(
            (total, member) => ({
                durationMs: total.durationMs + (member.effort?.[type]?.[period].durationMs ?? 0),
                calories: total.calories + (member.effort?.[type]?.[period].calories ?? 0),
            }),
            { durationMs: 0, calories: 0 },
        );
    const mine = roster.members.filter(
        (member) => viewer !== undefined && member.userUUID?.toLowerCase() === viewer.toLowerCase(),
    );
    return Object.fromEntries(
        roster.types.map((type) => [
            type,
            {
                week: { group: add(roster.members, type, "week"), mine: add(mine, type, "week") },
                month: { group: add(roster.members, type, "month"), mine: add(mine, type, "month") },
                year: { group: add(roster.members, type, "year"), mine: add(mine, type, "year") },
            },
        ]),
    );
}

function rosterToJson(roster: IRoster, includeAccount: boolean, viewer?: string) {
    return {
        effort: effortToJson(roster, viewer),
        week: roster.week,
        month: roster.month,
        year: roster.year,
        types: roster.types,
        series: roster.series,
        monthlySeries: roster.monthlySeries,
        members: roster.members.map((member) =>
            memberToJson(member, includeAccount, viewer),
        ),
    };
}

export function groupDetailToJson(
    detail: IGroupDetail,
    includeAccount: boolean,
    viewer?: string,
) {
    return {
        groupID: detail.group.groupID,
        name: detail.group.name,
        description: detail.group.description,
        levelName: detail.group.levelName ?? "",
        path: detail.path,
        ...imageToJson(detail.image),
        ...rosterToJson(detail.roster, includeAccount, viewer),
    };
}

export function activityGroupDetailToJson(
    detail: IActivityGroupDetail,
    includeAccount: boolean,
    viewer?: string,
) {
    return {
        ...activityGroupToJson(detail.group),
        ...imageToJson(detail.image),
        ...rosterToJson(detail.roster, includeAccount, viewer),
    };
}


// export class GroupDTO {
//     groupID: number;
//     name: string;
//     description: string;
//     building: string;

//     constructor(data: GroupDTO) {
//         this.groupID = data.groupID;
//         this.name = data.name;
//         this.description = data.description;
//         this.building = data.building;
//     }

//     // ─── Domain (GroupModel) → DTO ───────────────────
//     static fromDomain(group: Group): GroupDTO {
//         return new GroupDTO({
//             groupID: group.groupID,
//             name: group.name!,
//             description: group.description!,
//             building: group.building!,
//         } as GroupDTO);
//     }

//     // ─── Database row → DTO ─────────────────────────
//     static fromMap(row: Record<string, any>): GroupDTO {
//         return new GroupDTO({
//             groupID: Number(row["GroupID"]),
//             name: row["Name"],
//             description: row["Description"],
//             building: row["Building"],
//         } as GroupDTO);
//     }

//     // ─── JSON → DTO ─────────────────────────────────
//     static fromJson(json: Record<string, any>): GroupDTO {
//         return new GroupDTO({
//             groupID: json["groupID"],
//             name: json["name"],
//             description: json["description"],
//             building: json["building"],
//         } as GroupDTO);
//     }

//     // ─── DTO → Domain (GroupModel) ──────────────────
//     // Members are added separately.
//     toDomain(): Group {
//         return new Group(
//             this.name,
//             this.description,
//             this.building
//         );
//     }

//     // ─── DTO → JSON (API response) ──────────────────
//     toJson(): Record<string, any> {
//         return {
//             groupID: this.groupID,
//             name: this.name,
//             description: this.description,
//             building: this.building,
//         };
//     }
// }

