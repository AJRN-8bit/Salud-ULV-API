"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getActivityRecordsController = void 0;
// GET /admin/activities/:type: responde la lista; un fallo se registra y no da detalles.
const getActivityRecordsController = (useCase) => {
    return async (request, reply) => {
        try {
            const { type } = request.params;
            const records = await useCase.execute(type);
            return reply.status(200).send({ message: "Activity list", data: records });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading activities failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getActivityRecordsController = getActivityRecordsController;
//# sourceMappingURL=adminActivityController.js.map