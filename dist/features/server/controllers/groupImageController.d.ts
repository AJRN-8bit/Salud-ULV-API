import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { GetGroupImageUseCase, ListGroupImagesUseCase, RemoveGroupImageUseCase, SaveGroupImageUseCase } from "../../../core/application/usecases/group/groupImage_use-case.ts";
export declare const imageParamsSchema: {
    type: string;
    required: string[];
    properties: {
        kind: {
            type: string;
            enum: string[];
        };
        id: {
            type: string;
            minimum: number;
            maximum: number;
        };
    };
};
export declare const getGroupImageController: (useCase: GetGroupImageUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const listGroupImagesController: (useCase: ListGroupImagesUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const saveGroupImageController: (useCase: SaveGroupImageUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const removeGroupImageController: (useCase: RemoveGroupImageUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare function imageUploadErrorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply<import("fastify").RouteGenericInterface, import("fastify").RawServerDefault, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, unknown, import("fastify").FastifySchema, import("fastify").FastifyTypeProviderDefault, unknown>;
//# sourceMappingURL=groupImageController.d.ts.map