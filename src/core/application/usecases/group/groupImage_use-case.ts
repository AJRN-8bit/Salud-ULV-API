// UC-403 (archivo nuevo): guardar, quitar, listar y entregar la imagen de un grupo.
import { createHash } from "node:crypto";
import type { IGroupImageFile, IGroupImageRef, IGroupImageTarget } from "../../../models/groupImage.ts";
import type { IGroupImageRepo } from "../../repositories/repos/groupImages_repo.ts";
import { GroupError } from "./groupErrors.ts";
import { cleanJpeg, hasValidSize, MAX_IMAGE_BYTES } from "./jpeg.ts";

const notFound = () => new GroupError("GROUP_NOT_FOUND", "Group not found");

export class SaveGroupImageUseCase {
  constructor(private readonly repository: IGroupImageRepo) {}

  async execute(target: IGroupImageTarget, input: Buffer): Promise<IGroupImageRef> {
    const jpeg = input.length <= MAX_IMAGE_BYTES ? cleanJpeg(input) : null;
    if (!jpeg || !hasValidSize(jpeg)) {
      throw new GroupError("INVALID_IMAGE", "The image must be a 16:9 JPEG");
    }
    if (!(await this.repository.targetExists(target))) throw notFound();

    const version = createHash("sha256").update(jpeg.data).digest("hex").slice(0, 16);
    await this.repository.save(target, jpeg.data, version);
    return { ...target, version };
  }
}

export class RemoveGroupImageUseCase {
  constructor(private readonly repository: IGroupImageRepo) {}

  async execute(target: IGroupImageTarget): Promise<void> {
    if (!(await this.repository.remove(target))) {
      throw new GroupError("IMAGE_NOT_FOUND", "The group has no image");
    }
  }
}

export class ListGroupImagesUseCase {
  constructor(private readonly repository: IGroupImageRepo) {}

  execute(): Promise<IGroupImageRef[]> {
    return this.repository.list();
  }
}

export class GetGroupImageUseCase {
  constructor(private readonly repository: IGroupImageRepo) {}

  async execute(target: IGroupImageTarget): Promise<IGroupImageFile> {
    const image = await this.repository.read(target);
    if (!image) throw new GroupError("IMAGE_NOT_FOUND", "The group has no image");
    return image;
  }
}
