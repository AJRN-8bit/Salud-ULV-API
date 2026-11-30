export declare const GENDERS: readonly ["male", "female"];
export type Gender = (typeof GENDERS)[number];
/** `dateOfBirth` es un día de calendario (YYYY-MM-DD), sin hora ni zona. */
export interface IPersonalInfo {
    gender: Gender;
    dateOfBirth: string;
}
/** Lo guardado; null en lo que la persona aún no ha ingresado. */
export interface IStoredPersonalInfo {
    gender: Gender | null;
    dateOfBirth: string | null;
}
export interface IPersonalInfoView extends IStoredPersonalInfo {
    age: number | null;
}
//# sourceMappingURL=personalInfo.d.ts.map