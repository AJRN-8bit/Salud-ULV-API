import type { FastifyReply, FastifyRequest } from "fastify";
import { type DeleteActivityUseCase, type SaveActivityUseCase } from "../../../core/application/usecases/exercise/activity_usecases.ts";
import type { ActivityType } from "../../../core/models/activities.ts";
export declare function saveActivityController(type: ActivityType, useCase: SaveActivityUseCase): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare function deleteActivityController(type: ActivityType, useCase: DeleteActivityUseCase): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=activityController.d.ts.map