export type GroupErrorCode = "GROUP_NOT_FOUND" | "GROUP_NOT_JOINABLE" | "ALREADY_IN_GROUP" | "GROUP_ACCESS_DENIED" | "MEMBER_NOT_FOUND" | "INVALID_IMAGE" | "IMAGE_NOT_FOUND";
export declare class GroupError extends Error {
    readonly code: GroupErrorCode;
    constructor(code: GroupErrorCode, message: string);
}
//# sourceMappingURL=groupErrors.d.ts.map