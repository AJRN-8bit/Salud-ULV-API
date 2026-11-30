import type { IPersonalInfo, IPersonalInfoView } from "../../../models/personalInfo.ts";
import type { IPersonalInfoRepo } from "../../repositories/repos/personalInfo_repo.ts";
export declare const MINIMUM_AGE = 5;
export declare const MAXIMUM_AGE = 120;
export declare class InvalidBirthDateError extends Error {
    constructor();
}
/** Años cumplidos en `today`; ambas fechas en formato YYYY-MM-DD. */
export declare function ageOn(dateOfBirth: string, today: string): number;
export declare class SavePersonalInfoUseCase {
    private readonly repository;
    private readonly today;
    constructor(repository: IPersonalInfoRepo, today?: () => string);
    execute(userUUID: string, info: IPersonalInfo): Promise<IPersonalInfoView>;
}
export declare class GetPersonalInfoUseCase {
    private readonly repository;
    private readonly today;
    constructor(repository: IPersonalInfoRepo, today?: () => string);
    /** La edad se calcula al consultar: la guardada envejece con el tiempo. */
    execute(userUUID: string): Promise<IPersonalInfoView>;
}
//# sourceMappingURL=personalInfo_usecases.d.ts.map