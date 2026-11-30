import type { FastifyReply, FastifyRequest } from "fastify";
import { type GetPersonalInfoUseCase, type SavePersonalInfoUseCase } from "../../../core/application/usecases/profile/personalInfo_usecases.ts";
export declare function savePersonalInfoController(useCase: SavePersonalInfoUseCase): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare function getPersonalInfoController(useCase: GetPersonalInfoUseCase): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=personalInfoController.d.ts.map