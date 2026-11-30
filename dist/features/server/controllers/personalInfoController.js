"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.savePersonalInfoController = savePersonalInfoController;
exports.getPersonalInfoController = getPersonalInfoController;
const personalInfo_usecases_ts_1 = require("../../../core/application/usecases/profile/personalInfo_usecases.js");
// El usuario sale siempre de la sesión. No se registran los datos personales.
function savePersonalInfoController(useCase) {
    return async (request, reply) => {
        try {
            const { gender, dateOfBirth } = request.body;
            const data = await useCase.execute(request.authenticatedUser.userUUID, { gender, dateOfBirth });
            return reply.status(200).send({ message: "Personal information saved", data });
        }
        catch (error) {
            if (error instanceof personalInfo_usecases_ts_1.InvalidBirthDateError) {
                return reply.status(422).send({ error: error.message, code: "INVALID_BIRTH_DATE" });
            }
            request.log.error({ err: error }, "Saving personal information failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
}
function getPersonalInfoController(useCase) {
    return async (request, reply) => {
        try {
            const data = await useCase.execute(request.authenticatedUser.userUUID);
            return reply.status(200).send({ message: "Personal information", data });
        }
        catch (error) {
            request.log.error({ err: error }, "Reading personal information failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
}
//# sourceMappingURL=personalInfoController.js.map