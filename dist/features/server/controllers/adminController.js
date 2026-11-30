"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getGroupTreeController = exports.getGroupMembershipsController = exports.getAllAnthroRecordsController = exports.getUserDetailController = exports.getAllUsersController = exports.changeAdminRoleController = void 0;
// UC-003 (web). POST /admin/users/role: dar o quitar el rol de administrador.
// Quién hace el cambio sale del token, nunca del cuerpo.
const ROLE_ERRORS = {
    "not-found": [404, "User not found"],
    "actor-not-admin": [403, "Administrator role required"],
    self: [409, "Cannot remove your own administrator role"],
    "last-admin": [409, "Last administrator"],
};
const changeAdminRoleController = (repository) => {
    return async (request, reply) => {
        try {
            const { userCode, admin } = request.body;
            const result = await repository.changeRole({
                actorUUID: request.authenticatedUser.userUUID,
                userCode,
                grant: admin,
            });
            if (result !== "changed" && result !== "unchanged") {
                const [status, error] = ROLE_ERRORS[result];
                return reply.status(status).send({ error });
            }
            return reply
                .status(200)
                .send({ message: "Administrator role", data: { userCode, isAdmin: admin } });
        }
        catch (error) {
            request.log.error({ err: error }, "Changing an administrator role failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.changeAdminRoleController = changeAdminRoleController;
// GET /admin/users: responde la lista; un fallo se registra y no da detalles.
const getAllUsersController = (useCase) => {
    return async (request, reply) => {
        try {
            const users = await useCase.execute();
            return reply.status(200).send({ message: "User list", data: users });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading users failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getAllUsersController = getAllUsersController;
// UC-202 (web). POST /admin/users/detail: 404 si la matrícula no existe.
const getUserDetailController = (useCase) => {
    return async (request, reply) => {
        try {
            const { userCode } = request.body;
            const detail = await useCase.execute(userCode);
            if (!detail)
                return reply.status(404).send({ error: "User not found" });
            return reply.status(200).send({ message: "User detail", data: detail });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading a user detail failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getUserDetailController = getUserDetailController;
// UC-301 (web). GET /admin/anthropometrics: todos los registros antropométricos.
const getAllAnthroRecordsController = (useCase) => {
    return async (request, reply) => {
        try {
            const records = await useCase.execute();
            return reply.status(200).send({ message: "Anthropometric records", data: records });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading anthropometric records failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getAllAnthroRecordsController = getAllAnthroRecordsController;
// UC-501 (web). GET /admin/groups/memberships: grupos de cada persona y desde cuándo.
const getGroupMembershipsController = (useCase) => {
    return async (request, reply) => {
        try {
            const memberships = await useCase.execute();
            return reply.status(200).send({ message: "Group memberships", data: memberships });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading group memberships failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getGroupMembershipsController = getGroupMembershipsController;
// GET /admin/groups: árbol completo, solo con los campos que usa la web.
const getGroupTreeController = (repository) => {
    return async (request, reply) => {
        try {
            const tree = await repository.getGroupTree();
            return reply.status(200).send({
                message: "Group tree",
                data: tree.map((group) => ({
                    groupID: group.groupID,
                    parentGroupID: group.parentGroupID ?? null,
                    typeID: group.typeID,
                    name: group.name,
                    levelName: group.levelName ?? "",
                    isJoinable: group.isJoinable ?? false,
                })),
            });
        }
        catch (error) {
            request.log.error({ err: error }, "Loading the group tree failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.getGroupTreeController = getGroupTreeController;
//# sourceMappingURL=adminController.js.map