import type { IUserProfile } from "../../../models/userDetail.ts";
export interface IUserProfileRepo {
    /** null si no existe la matrícula. `age` es la guardada en la base. */
    findByCode(userCode: string): Promise<IUserProfile | null>;
}
//# sourceMappingURL=userProfile_repo.d.ts.map