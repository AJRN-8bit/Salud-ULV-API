"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveActivityController = saveActivityController;
exports.deleteActivityController = deleteActivityController;
const activity_usecases_ts_1 = require("../../../core/application/usecases/exercise/activity_usecases.js");
function saveActivityController(type, useCase) {
    return async (request, reply) => {
        try {
            const body = request.body;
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
        }
        catch (error) {
            if (error instanceof activity_usecases_ts_1.ImplausibleActivityError) {
                return reply.status(422).send({ error: error.message, code: "IMPLAUSIBLE_SPEED" });
            }
            request.log.error({ err: error }, "Saving activity failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
}
function deleteActivityController(type, useCase) {
    return async (request, reply) => {
        try {
            const { activityID } = request.params;
            await useCase.execute(type, activityID, request.authenticatedUser.userUUID);
            return reply.status(200).send({ message: "Activity deleted" });
        }
        catch (error) {
            request.log.error({ err: error }, "Deleting activity failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
}
//# sourceMappingURL=activityController.js.map