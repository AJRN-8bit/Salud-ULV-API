import type { FastifyReply, FastifyRequest } from "fastify";
import type { IAddMemberUseCase, IGetActivityGroupsUseCase, IGetGroupsList, IGetGroupWithMembersUseCase, IGetMyGroupsUseCase, ILeaveActivityGroupUseCase, ISetActivityGroupUseCase } from "../../../core/application/repositories/use-cases/group_usecases.ts";
export declare function sendGroupError(request: FastifyRequest, reply: FastifyReply, error: unknown, context: string): FastifyReply<import("fastify").RouteGenericInterface, import("fastify").RawServerDefault, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, unknown, import("fastify").FastifySchema, import("fastify").FastifyTypeProviderDefault, unknown>;
export declare const addMemberToGroupController: (useCase: IAddMemberUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getGroupsListController: (useCase: IGetGroupsList) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getGroupWithMembersController: (useCase: IGetGroupWithMembersUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getMyGroupsController: (useCase: IGetMyGroupsUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getActivityGroupsController: (useCase: IGetActivityGroupsUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const setActivityGroupController: (useCase: ISetActivityGroupUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const leaveActivityGroupController: (useCase: ILeaveActivityGroupUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=groupController.d.ts.map