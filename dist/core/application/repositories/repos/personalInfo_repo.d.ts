import type { IPersonalInfo, IStoredPersonalInfo } from "../../../models/personalInfo.ts";
export interface IPersonalInfoRepo {
    save(userUUID: string, info: IPersonalInfo, age: number): Promise<void>;
    find(userUUID: string): Promise<IStoredPersonalInfo>;
}
//# sourceMappingURL=personalInfo_repo.d.ts.map