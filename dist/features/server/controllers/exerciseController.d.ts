import type { FastifyReply, FastifyRequest } from "fastify";
import ExerciseRepo from "../../external/mssql/queries/exercise_repo.ts";
export declare function saveExerciseController(repository: ExerciseRepo): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare function getExercisesController(repository: ExerciseRepo): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
export declare function deleteExerciseController(repository: ExerciseRepo): (request: FastifyRequest, reply: FastifyReply) => Promise<never>;
//# sourceMappingURL=exerciseController.d.ts.map