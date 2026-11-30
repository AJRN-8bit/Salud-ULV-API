import type { FastifyReply, FastifyRequest } from "fastify";
import {
  InvalidBirthDateError,
  type GetPersonalInfoUseCase,
  type SavePersonalInfoUseCase,
} from "../../../core/application/usecases/profile/personalInfo_usecases.ts";
import type { IPersonalInfo } from "../../../core/models/personalInfo.ts";

// El usuario sale siempre de la sesión. No se registran los datos personales.
export function savePersonalInfoController(useCase: SavePersonalInfoUseCase) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { gender, dateOfBirth } = request.body as IPersonalInfo;
      const data = await useCase.execute(request.authenticatedUser.userUUID, { gender, dateOfBirth });
      return reply.status(200).send({ message: "Personal information saved", data });
    } catch (error) {
      if (error instanceof InvalidBirthDateError) {
        return reply.status(422).send({ error: error.message, code: "INVALID_BIRTH_DATE" });
      }
      request.log.error({ err: error }, "Saving personal information failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
}

export function getPersonalInfoController(useCase: GetPersonalInfoUseCase) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await useCase.execute(request.authenticatedUser.userUUID);
      return reply.status(200).send({ message: "Personal information", data });
    } catch (error) {
      request.log.error({ err: error }, "Reading personal information failed");
      return reply.status(500).send({ error: "Internal Server Error" });
    }
  };
}
