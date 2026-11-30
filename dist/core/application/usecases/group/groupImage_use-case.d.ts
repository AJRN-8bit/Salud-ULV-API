import type { IGroupImageFile, IGroupImageRef, IGroupImageTarget } from "../../../models/groupImage.ts";
import type { IGroupImageRepo } from "../../repositories/repos/groupImages_repo.ts";
export declare class SaveGroupImageUseCase {
    private readonly repository;
    constructor(repository: IGroupImageRepo);
    execute(target: IGroupImageTarget, input: Buffer): Promise<IGroupImageRef>;
}
export declare class RemoveGroupImageUseCase {
    private readonly repository;
    constructor(repository: IGroupImageRepo);
    execute(target: IGroupImageTarget): Promise<void>;
}
export declare class ListGroupImagesUseCase {
    private readonly repository;
    constructor(repository: IGroupImageRepo);
    execute(): Promise<IGroupImageRef[]>;
}
export declare class GetGroupImageUseCase {
    private readonly repository;
    constructor(repository: IGroupImageRepo);
    execute(target: IGroupImageTarget): Promise<IGroupImageFile>;
}
//# sourceMappingURL=groupImage_use-case.d.ts.map