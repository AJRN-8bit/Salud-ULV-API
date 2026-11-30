import type { AdminRoleResult, IAdminRoleChange, IAdminRoleRepo } from "../../../../core/application/repositories/repos/adminRoles_repo.ts";
export default class AdminRoleRepo implements IAdminRoleRepo {
    isAdmin(userUUID: string): Promise<boolean>;
    changeRole(change: IAdminRoleChange): Promise<AdminRoleResult>;
    private apply;
}
//# sourceMappingURL=adminRoles_repo.d.ts.map