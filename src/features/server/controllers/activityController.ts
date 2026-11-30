import type { FastifyReply, FastifyRequest } from "fastify";
import {
  ImplausibleActivityError,
  type DeleteActivityUseCase,
  type SaveActivityUseCase,
} from "../../../core/application/usecases/exercise/activity_usecases.ts";
import type { ActivityType, IActivity } from "../../../core/models/activities.ts";

export function saveActivityController(type: ActivityType, useCase: SaveActivityUseCase) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = request.body as Omit<IActivity, "userUUID">;
      // El usuario sale siempre de la sesión.
      const outcome = await useCase.execute(type, {
        ...body,
        heartRate: body.heartRate ?? null,
        userUUID: request.authenticatedUser.userUUID,
      });
      if (outcome === "taken") {
        return reply.status(409).send({ error: "Activity identifier already used" });
      }
      return reply.status(200).send({ message: "Activity saved", created: outcome === "created" });
    } catch (error) {
      if (error instanceof ImplausibleActivityError) {
        return reply.status(422).send({ error: error.message, code: "IMPLAUSIBLE_SPEED" });
      }
      request.log.error({ err: error }, "Saving activity failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
}

export function deleteActivityController(type: ActivityType, useCase: DeleteActivityUseCase) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { activityID } = request.params as { activityID: string };
      await useCase.execute(type, activityID, request.authenticatedUser.userUUID);
      return reply.status(200).send({ message: "Activity deleted" });
    } catch (error) {
      request.log.error({ err: error }, "Deleting activity failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
}
