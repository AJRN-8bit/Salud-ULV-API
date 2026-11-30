import type { FastifyInstance } from "fastify";
import type { IActivityRecordsRepo } from "../../../core/application/repositories/repos/activityRecords_repo.ts";
import { GetActivityRecordsUseCase } from "../../../core/application/usecases/admin/getActivityRecords.ts";
import { ACTIVITY_TYPES } from "../../../core/models/activities.ts";
import ActivityRecordsRepo from "../../external/mssql/queries/activityRecords_repo.ts";
import { requireAdmin } from "../authenticatedUser.ts";
import { getActivityRecordsController } from "../controllers/adminActivityController.ts";

// Actividades físicas para el panel web (solo lectura, solo rol Admin):
//   GET /admin/activities/{walk|running|cycling}
export interface AdminActivityRoutesOptions {
  repository?: IActivityRecordsRepo;
}

export async function adminActivityRoutes(fastify: FastifyInstance, options: AdminActivityRoutesOptions = {}) {
  const repository = options.repository ?? new ActivityRecordsRepo();

  // En onRequest: sin rol Admin no se llega ni a validar la petición.
  fastify.addHook("onRequest", requireAdmin);

  fastify.get("/:type", {
    schema: {
      params: {
        type: "object",
        properties: { type: { type: "string", enum: [...ACTIVITY_TYPES] } },
      },
    },
    handler: getActivityRecordsController(new GetActivityRecordsUseCase(repository)),
  });
}
