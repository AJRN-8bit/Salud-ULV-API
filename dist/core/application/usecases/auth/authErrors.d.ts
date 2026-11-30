export interface UserFieldLimits {
    firstname?: number;
    surname?: number;
    lastname?: number;
    email?: number;
    userCode?: number;
}
/** Un dato no cabe en su columna de SaludULV.Users. */
export declare class FieldTooLongError extends Error {
    readonly field: string;
    readonly maxLength: number | undefined;
    constructor(field: string, maxLength?: number);
}
export declare class LastAdminError extends Error {
    constructor();
}
//# sourceMappingURL=authErrors.d.ts.map