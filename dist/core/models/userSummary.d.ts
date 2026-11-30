export interface IUserSummary {
    userCode: string;
    firstname: string;
    surname: string;
    lastname: string;
    gender: string | null;
    /** AAAA-MM-DD */
    dateOfBirth: string | null;
    age: number | null;
    /** SaludULV.MemberType: Employee o Student. */
    memberType: string | null;
    groupID: number | null;
    groupName: string | null;
    /** ISO 8601 */
    registeredAt: string | null;
}
//# sourceMappingURL=userSummary.d.ts.map