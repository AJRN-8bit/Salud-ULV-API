import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { IPersonalInfoRepo } from "../../../core/application/repositories/repos/personalInfo_repo.ts";
import {
  GetPersonalInfoUseCase,
  SavePersonalInfoUseCase,
} from "../../../core/application/usecases/profile/personalInfo_usecases.ts";
import { GENDERS } from "../../../core/models/personalInfo.ts";
import PersonalInfoRepo from "../../external/mssql/queries/personalInfo_repo.ts";
import { authenticateRequest } from "../authenticatedUser.ts";
import {
  getPersonalInfoController,
  savePersonalInfoController,
} from "../controllers/personalInfoController.ts";

// UC-502: datos personales propios.
//   GET /user/personal-info
//   PUT /user/personal-info   { gender, dateOfBirth }
export interface PersonalInfoRoutesOptions {
  repository?: IPersonalInfoRepo;
}

// Precondición del caso de uso: autenticado y con rol de miembro.
async function requireMember(request: FastifyRequest, reply: FastifyReply) {
  await authenticateRequest(request, reply);
  if (reply.sent) return;
  if (!request.authenticatedUser.roles.includes("Member")) {
    await reply.status(403).send({ error: "Member role required" });
  }
}

export async function personalInfoRoutes(fastify: FastifyInstance, options: PersonalInfoRoutesOptions = {}) {
  const repository = options.repository ?? new PersonalInfoRepo();

  fastify.addHook("onRequest", requireMember);

  fastify.get("/personal-info", {
    handler: getPersonalInfoController(new GetPersonalInfoUseCase(repository)),
  });
  fastify.put("/personal-info", {
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["gender", "dateOfBirth"],
        properties: {
          gender: { type: "string", enum: [...GENDERS] },
          dateOfBirth: { type: "string", format: "date" },
        },
      },
    },
    handler: savePersonalInfoController(new SavePersonalInfoUseCase(repository)),
  });
}
