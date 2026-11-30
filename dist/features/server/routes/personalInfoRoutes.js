"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.personalInfoRoutes = personalInfoRoutes;
const personalInfo_usecases_ts_1 = require("../../../core/application/usecases/profile/personalInfo_usecases.js");
const personalInfo_ts_1 = require("../../../core/models/personalInfo.js");
const personalInfo_repo_ts_1 = __importDefault(require("../../external/mssql/queries/personalInfo_repo.js"));
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const personalInfoController_ts_1 = require("../controllers/personalInfoController.js");
// Precondición del caso de uso: autenticado y con rol de miembro.
async function requireMember(request, reply) {
    await (0, authenticatedUser_ts_1.authenticateRequest)(request, reply);
    if (reply.sent)
        return;
    if (!request.authenticatedUser.roles.includes("Member")) {
        await reply.status(403).send({ error: "Member role required" });
    }
}
async function personalInfoRoutes(fastify, options = {}) {
    const repository = options.repository ?? new personalInfo_repo_ts_1.default();
    fastify.addHook("onRequest", requireMember);
    fastify.get("/personal-info", {
        handler: (0, personalInfoController_ts_1.getPersonalInfoController)(new personalInfo_usecases_ts_1.GetPersonalInfoUseCase(repository)),
    });
    fastify.put("/personal-info", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["gender", "dateOfBirth"],
                properties: {
                    gender: { type: "string", enum: [...personalInfo_ts_1.GENDERS] },
                    dateOfBirth: { type: "string", format: "date" },
                },
            },
        },
        handler: (0, personalInfoController_ts_1.savePersonalInfoController)(new personalInfo_usecases_ts_1.SavePersonalInfoUseCase(repository)),
    });
}
//# sourceMappingURL=personalInfoRoutes.js.map