import type { MemberInfo } from "../../../models/member.ts";
import type { IUser, User } from "../../../models/user.ts";
import type { UserFieldLimits } from "../../usecases/auth/authErrors.ts";
export interface IAuthRepo {
    registerMember(user: User, password: string): Promise<void>;
    registerAccount(user: User, passwordHash: string, typeID: number): Promise<void>;
    ensureMemberAccess(userUUID: string): Promise<void>;
    getUserFieldLimits(): Promise<UserFieldLimits>;
    login(input: string): Promise<{
        user: IUser;
        passwordHash: string;
    } | null>;
    findByUUID(userUUID: string): Promise<IUser | null>;
    setUserRole(userUUID: string): Promise<void>;
    registerMemberInfo(info: MemberInfo): Promise<void>;
    getUserRoles(userUUID: string): Promise<string[] | null>;
    setMemberTypeID(userUUID: string, type: number): Promise<void>;
    getMemberType(userUUID: string): Promise<number | null>;
    getMemberGroupID(userUUID: string): Promise<number | null>;
    findByEmail(email: string): Promise<boolean | null>;
    findByCode(code: string): Promise<boolean | null>;
    changePassword(email: string, newPw: string): Promise<boolean | null>;
    deleteAccount(email: string): Promise<void>;
}
//# sourceMappingURL=auth_repo.d.ts.map