import type { IPersonalInfoRepo } from "../../../../core/application/repositories/repos/personalInfo_repo.ts";
import { type IPersonalInfo, type IStoredPersonalInfo } from "../../../../core/models/personalInfo.ts";
export default class PersonalInfoRepo implements IPersonalInfoRepo {
    save(userUUID: string, info: IPersonalInfo, age: number): Promise<void>;
    find(userUUID: string): Promise<IStoredPersonalInfo>;
}
//# sourceMappingURL=personalInfo_repo.d.ts.map