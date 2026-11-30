// UC-403 (archivo nuevo): controladores de la imagen de un grupo.
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import {
  GetGroupImageUseCase,
  ListGroupImagesUseCase,
  RemoveGroupImageUseCase,
  SaveGroupImageUseCase,
} from "../../../core/application/usecases/group/groupImage_use-case.ts";
import type { IGroupImageTarget } from "../../../core/models/groupImage.ts";
import { sendGroupError } from "./groupController.ts";

export const imageParamsSchema = {
  type: "object",
  required: ["kind", "id"],
  properties: {
    kind: { type: "string", enum: ["ulv", "activity"] },
    id: { type: "integer", minimum: 1, maximum: 2147483647 },
  },
};

const target = (request: FastifyRequest) => request.params as IGroupImageTarget;

const unsupported = { error: "The image must be a JPEG", code: "UNSUPPORTED_IMAGE" };

export const getGroupImageController = (useCase: GetGroupImageUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const image = await useCase.execute(target(request));
      return reply.status(200).type("image/jpeg").send(image.data);
    } catch (error) {
      return sendGroupError(request, reply, error, "Loading group image failed");
    }
  };
};

export const listGroupImagesController = (useCase: ListGroupImagesUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return reply.status(200).send({ message: "Group images", data: await useCase.execute() });
    } catch (error) {
      return sendGroupError(request, reply, error, "Listing group images failed");
    }
  };
};

export const saveGroupImageController = (useCase: SaveGroupImageUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      if (!Buffer.isBuffer(request.body)) return reply.status(415).send(unsupported);
      const image = await useCase.execute(target(request), request.body);
      return reply.status(200).send({ message: "Group image saved", data: image });
    } catch (error) {
      return sendGroupError(request, reply, error, "Saving group image failed");
    }
  };
};

export const removeGroupImageController = (useCase: RemoveGroupImageUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await useCase.execute(target(request));
      return reply.status(200).send({ message: "Group image removed" });
    } catch (error) {
      return sendGroupError(request, reply, error, "Removing group image failed");
    }
  };
};

// El manejador general responde 500 a todo lo que no sea de validación; en la
// subida hay que decir si pesa demasiado o no es un JPG.
export function imageUploadErrorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error.statusCode === 413) {
    return reply.status(413).send({ error: "The image is too large", code: "IMAGE_TOO_LARGE" });
  }
  if (error.statusCode === 415) return reply.status(415).send(unsupported);
  if (error.validation) return reply.status(400).send({ error: "Invalid request" });
  request.log.error({ err: error }, "Group image upload failed");
  return reply.status(500).send({ error: "Internal Server Error" });
}
