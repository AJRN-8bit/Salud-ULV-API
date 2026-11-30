// UC-401 (cambios): ver un grupo devuelve su ruta e integrantes con actividad;
// nuevos contratos de "mis grupos" y de los grupos de actividad.
import type {
  IActivityGroup,
  IGroup,
  IGroupDetail,
  IMyGroups,
} from "../../../models/groups.ts";

export interface IAddMemberUseCase {
  execute(groupID: number, userUUID: string, typeID: number): Promise<void>;
}

export interface IGetGroupWithMembersUseCase {
  execute(
    groupID: number,
    occupationID: number,
    userUUID: string,
    isAdmin: boolean,
  ): Promise<IGroupDetail | null>;
}

export interface IGetGroupsList {
  execute(typeID: number): Promise<IGroup[] | null>;
}

export interface IGetMyGroupsUseCase {
  execute(userUUID: string): Promise<IMyGroups>;
}

export interface IGetActivityGroupsUseCase {
  execute(): Promise<IActivityGroup[]>;
}

export interface ISetActivityGroupUseCase {
  execute(activityGroupID: number, userUUID: string): Promise<void>;
}

export interface ILeaveActivityGroupUseCase {
  execute(userUUID: string): Promise<void>;
}
