"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetGroupImageUseCase = exports.ListGroupImagesUseCase = exports.RemoveGroupImageUseCase = exports.SaveGroupImageUseCase = void 0;
// UC-403 (archivo nuevo): guardar, quitar, listar y entregar la imagen de un grupo.
const node_crypto_1 = require("node:crypto");
const groupErrors_ts_1 = require("./groupErrors.js");
const jpeg_ts_1 = require("./jpeg.js");
const notFound = () => new groupErrors_ts_1.GroupError("GROUP_NOT_FOUND", "Group not found");
class SaveGroupImageUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(target, input) {
        const jpeg = input.length <= jpeg_ts_1.MAX_IMAGE_BYTES ? (0, jpeg_ts_1.cleanJpeg)(input) : null;
        if (!jpeg || !(0, jpeg_ts_1.hasValidSize)(jpeg)) {
            throw new groupErrors_ts_1.GroupError("INVALID_IMAGE", "The image must be a 16:9 JPEG");
        }
        if (!(await this.repository.targetExists(target)))
            throw notFound();
        const version = (0, node_crypto_1.createHash)("sha256").update(jpeg.data).digest("hex").slice(0, 16);
        await this.repository.save(target, jpeg.data, version);
        return { ...target, version };
    }
}
exports.SaveGroupImageUseCase = SaveGroupImageUseCase;
class RemoveGroupImageUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(target) {
        if (!(await this.repository.remove(target))) {
            throw new groupErrors_ts_1.GroupError("IMAGE_NOT_FOUND", "The group has no image");
        }
    }
}
exports.RemoveGroupImageUseCase = RemoveGroupImageUseCase;
class ListGroupImagesUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    execute() {
        return this.repository.list();
    }
}
exports.ListGroupImagesUseCase = ListGroupImagesUseCase;
class GetGroupImageUseCase {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async execute(target) {
        const image = await this.repository.read(target);
        if (!image)
            throw new groupErrors_ts_1.GroupError("IMAGE_NOT_FOUND", "The group has no image");
        return image;
    }
}
exports.GetGroupImageUseCase = GetGroupImageUseCase;
//# sourceMappingURL=groupImage_use-case.js.map