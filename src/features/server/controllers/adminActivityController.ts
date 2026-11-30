import type { FastifyReply, FastifyRequest } from "fastify";
import type { GetActivityRecordsUseCase } from "../../../core/application/usecases/admin/getActivityRecords.ts";
import type { ActivityType } from "../../../core/models/activities.ts";

// GET /admin/activities/:type: responde la lista; un fallo se registra y no da detalles.
export const getActivityRecordsController = (useCase: GetActivityRecordsUseCase) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { type } = request.params as { type: ActivityType };
      const records = await useCase.execute(type);
      return reply.status(200).send({ message: "Activity list", data: records });
    } catch (error) {
      request.log.error({ err: error }, "Loading activities failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
};
