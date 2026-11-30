import type { FastifyReply, FastifyRequest } from "fastify";
import type { IAdminRoleRepo } from "../../../core/application/repositories/repos/adminRoles_repo.ts";
import type { IGroupRepo } from "../../../core/application/repositories/repos/groups_repo.ts";
import type { GetAllAnthroRecordsUseCase } from "../../../core/application/usecases/admin/getAllAnthroRecords.ts";
import type { GetAllUsersUseCase } from "../../../core/application/usecases/admin/getAllUsers.ts";
import type { GetGroupMembershipsUseCase } from "../../../core/application/usecases/admin/getGroupMemberships.ts";
import type { GetUserDetailUseCase } from "../../../core/application/usecases/admin/getUserDetail.ts";
export declare const changeAdminRoleController: (repository: IAdminRoleRepo) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getAllUsersController: (useCase: GetAllUsersUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getUserDetailController: (useCase: GetUserDetailUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getAllAnthroRecordsController: (useCase: GetAllAnthroRecordsUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getGroupMembershipsController: (useCase: GetGroupMembershipsUseCase) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare const getGroupTreeController: (repository: Pick<IGroupRepo, "getGroupTree">) => (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=adminController.d.ts.map