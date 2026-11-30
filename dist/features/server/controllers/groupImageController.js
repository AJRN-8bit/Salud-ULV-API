"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.removeGroupImageController = exports.saveGroupImageController = exports.listGroupImagesController = exports.getGroupImageController = exports.imageParamsSchema = void 0;
exports.imageUploadErrorHandler = imageUploadErrorHandler;
const groupController_ts_1 = require("./groupController.js");
exports.imageParamsSchema = {
    type: "object",
    required: ["kind", "id"],
    properties: {
        kind: { type: "string", enum: ["ulv", "activity"] },
        id: { type: "integer", minimum: 1, maximum: 2147483647 },
    },
};
const target = (request) => request.params;
const unsupported = { error: "The image must be a JPEG", code: "UNSUPPORTED_IMAGE" };
const getGroupImageController = (useCase) => {
    return async (request, reply) => {
        try {
            const image = await useCase.execute(target(request));
            return reply.status(200).type("image/jpeg").send(image.data);
        }
        catch (error) {
            return (0, groupController_ts_1.sendGroupError)(request, reply, error, "Loading group image failed");
        }
    };
};
exports.getGroupImageController = getGroupImageController;
const listGroupImagesController = (useCase) => {
    return async (request, reply) => {
        try {
            return reply.status(200).send({ message: "Group images", data: await useCase.execute() });
        }
        catch (error) {
            return (0, groupController_ts_1.sendGroupError)(request, reply, error, "Listing group images failed");
        }
    };
};
exports.listGroupImagesController = listGroupImagesController;
const saveGroupImageController = (useCase) => {
    return async (request, reply) => {
        try {
            if (!Buffer.isBuffer(request.body))
                return reply.status(415).send(unsupported);
            const image = await useCase.execute(target(request), request.body);
            return reply.status(200).send({ message: "Group image saved", data: image });
        }
        catch (error) {
            return (0, groupController_ts_1.sendGroupError)(request, reply, error, "Saving group image failed");
        }
    };
};
exports.saveGroupImageController = saveGroupImageController;
const removeGroupImageController = (useCase) => {
    return async (request, reply) => {
        try {
            await useCase.execute(target(request));
            return reply.status(200).send({ message: "Group image removed" });
        }
        catch (error) {
            return (0, groupController_ts_1.sendGroupError)(request, reply, error, "Removing group image failed");
        }
    };
};
exports.removeGroupImageController = removeGroupImageController;
// El manejador general responde 500 a todo lo que no sea de validación; en la
// subida hay que decir si pesa demasiado o no es un JPG.
function imageUploadErrorHandler(error, request, reply) {
    if (error.statusCode === 413) {
        return reply.status(413).send({ error: "The image is too large", code: "IMAGE_TOO_LARGE" });
    }
    if (error.statusCode === 415)
        return reply.status(415).send(unsupported);
    if (error.validation)
        return reply.status(400).send({ error: "Invalid request" });
    request.log.error({ err: error }, "Group image upload failed");
    return reply.status(500).send({ error: "Internal Server Error" });
}
//# sourceMappingURL=groupImageController.js.map