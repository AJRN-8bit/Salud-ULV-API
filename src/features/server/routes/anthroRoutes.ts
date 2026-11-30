import type { FastifyInstance } from "fastify";
import { SaveAnthroUseCase } from "../../../core/application/usecases/anthropometric/saveAntrho_usecase.ts";
import AnthroRepo from "../../external/mssql/queries/anthro_repo.ts";
import {
  GetAllAnthroController,
  GetByUserCodeAnthroController,
  SaveAnthroController,
} from "../controllers/anthropController.ts";
import { GetAllAnthroUseCase } from "../../../core/application/usecases/anthropometric/getAllAnthro_usecase.ts";
import { GetByUserIDUseCase } from "../../../core/application/usecases/anthropometric/getByUserCode_usercase.ts";
import { authenticateRequest, requireAdmin } from "../authenticatedUser.ts";

const repository = new AnthroRepo();

const saveUseCase = new SaveAnthroUseCase(repository);
const getAllUseCase = new GetAllAnthroUseCase(repository);
const getByUserCodeCase = new GetByUserIDUseCase(repository);

const saveController = SaveAnthroController(saveUseCase);
const getAllController = GetAllAnthroController(getAllUseCase);
const getByUserCodeController =
  GetByUserCodeAnthroController(getByUserCodeCase);

export async function anthroRoutes(fastify: FastifyInstance) {
  fastify.post("/save", {
    preHandler: authenticateRequest,
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: [
          "anthropometricID",
          "height",
          "weight",
          "smm",
          "fatMass",
          "bodyFatPercentage",
          "bmi",
          "whr",
          "registeredAt",
        ],
        properties: {
          anthropometricID: { type: "string", format: "uuid" },
          height: { type: "number", minimum: 0, maximum: 300 },
          weight: { type: "number", minimum: 0, maximum: 700 },
          // Solo se aceptan registros con datos avanzados: smm, % de grasa e
          // ICC mayores que 0. La masa de grasa sí puede ser 0.
          smm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
          fatMass: { type: "number", minimum: 0, maximum: 500 },
          bodyFatPercentage: { type: "number", exclusiveMinimum: 0, maximum: 100 },
          bmi: { type: "number", minimum: 0, maximum: 150 },
          whr: { type: "number", exclusiveMinimum: 0, maximum: 5 },
          registeredAt: { type: "string", format: "date-time" },
        },
      },
    },
    handler: saveController,
  });
  fastify.get("/get/all", { preHandler: requireAdmin }, getAllController);
  fastify.get(
    "/get/:userCode",
    { preHandler: authenticateRequest },
    getByUserCodeController,
  );
}
