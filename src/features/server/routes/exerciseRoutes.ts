import type { FastifyInstance } from "fastify";
import type { IActivityRepo } from "../../../core/application/repositories/repos/activity_repo.ts";
import {
  DeleteActivityUseCase,
  SaveActivityUseCase,
} from "../../../core/application/usecases/exercise/activity_usecases.ts";
import { ACTIVITY_TYPES, type ActivityType } from "../../../core/models/activities.ts";
import ActivityRepo from "../../external/mssql/queries/activity_repo.ts";
import { authenticateRequest } from "../authenticatedUser.ts";
import { deleteActivityController, saveActivityController } from "../controllers/activityController.ts";

// UC-402: cada actividad se envía por separado:
//   POST   /exercise/{walk|running|cycling}
//   DELETE /exercise/{walk|running|cycling}/:activityID
export interface ExerciseRoutesOptions {
  repository?: IActivityRepo;
}

const number = (maximum: number, minimum = 0) => ({ type: "number", minimum, maximum });

const common = {
  activityID: { type: "string", format: "uuid" },
  registeredAt: { type: "string", format: "date-time" },
  durationMs: { type: "integer", minimum: 0, maximum: 172_800_000 },
  caloriesBurned: number(100_000),
  distance: number(1_000_000),
  avgPace: number(100_000),
  elevationGain: number(100_000, -100_000),
  avgCadence: number(1000),
  heartRate: { type: ["number", "null"], minimum: 0, maximum: 300 },
};

const speeds = { speed: number(100), avgSpeed: number(100) };

const typeProperties: Record<ActivityType, Record<string, unknown>> = {
  walk: {
    steps: { type: "integer", minimum: 0, maximum: 500_000 },
    avgSteps: number(500_000),
    recordingMode: { type: "string", enum: ["manual", "automatic"] },
  },
  running: speeds,
  cycling: { ...speeds, avgElevationGain: number(100_000, -100_000) },
};

function bodySchema(type: ActivityType) {
  const properties = { ...common, ...typeProperties[type] };
  return {
    type: "object",
    additionalProperties: false,
    required: Object.keys(properties).filter((key) => key !== "heartRate" && key !== "recordingMode"),
    properties,
  };
}

export async function exerciseRoutes(fastify: FastifyInstance, options: ExerciseRoutesOptions = {}) {
  const repository = options.repository ?? new ActivityRepo();
  const save = new SaveActivityUseCase(repository);
  const remove = new DeleteActivityUseCase(repository);

  // En onRequest: sin sesión es 401 antes de validar el cuerpo.
  fastify.addHook("onRequest", authenticateRequest);

  for (const type of ACTIVITY_TYPES) {
    fastify.post(`/${type}`, {
      schema: { body: bodySchema(type) },
      handler: saveActivityController(type, save),
    });
    fastify.delete(`/${type}/:activityID`, {
      schema: { params: { type: "object", properties: { activityID: { type: "string", format: "uuid" } } } },
      handler: deleteActivityController(type, remove),
    });
  }
}
