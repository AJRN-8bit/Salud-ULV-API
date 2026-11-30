import type { IGroupImageRepo } from "../../../../core/application/repositories/repos/groupImages_repo.ts";
import type { IGroupImageFile, IGroupImageRef, IGroupImageTarget } from "../../../../core/models/groupImage.ts";
export default class GroupImageRepo implements IGroupImageRepo {
    private run;
    targetExists(target: IGroupImageTarget): Promise<boolean>;
    list(): Promise<IGroupImageRef[]>;
    find(target: IGroupImageTarget): Promise<IGroupImageRef | null>;
    read(target: IGroupImageTarget): Promise<IGroupImageFile | null>;
    save(target: IGroupImageTarget, data: Buffer, version: string): Promise<void>;
    remove(target: IGroupImageTarget): Promise<boolean>;
}
//# sourceMappingURL=groupImages_repo.d.ts.map