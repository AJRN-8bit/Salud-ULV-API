"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.groupRoutes = groupRoutes;
const activityGroups_use_case_ts_1 = require("../../../core/application/usecases/group/activityGroups_use-case.js");
const addMember_use_case_ts_1 = __importDefault(require("../../../core/application/usecases/group/addMember_use-case.js"));
const getGroupWIthMembers_user_case_ts_1 = require("../../../core/application/usecases/group/getGroupWIthMembers_user-case.js");
const getGroupList_use_case_ts_1 = require("../../../core/application/usecases/group/getGroupList_use-case.js");
const getMyGroups_use_case_ts_1 = require("../../../core/application/usecases/group/getMyGroups_use-case.js");
const group_repo_ts_1 = __importDefault(require("../../external/mssql/queries/group_repo.js"));
const groupImage_use_case_ts_1 = require("../../../core/application/usecases/group/groupImage_use-case.js");
const groupImages_repo_ts_1 = __importDefault(require("../../external/mssql/queries/groupImages_repo.js"));
const groupImageController_ts_1 = require("../controllers/groupImageController.js");
const authenticatedUser_ts_1 = require("../authenticatedUser.js");
const groupController_ts_1 = require("../controllers/groupController.js");
async function groupRoutes(fastify, options = {}) {
    const repository = options.repository ?? new group_repo_ts_1.default();
    const images = options.images ?? new groupImages_repo_ts_1.default();
    fastify.addHook("preHandler", authenticatedUser_ts_1.authenticateRequest);
    fastify.post("/add", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["groupID"],
                properties: {
                    groupID: { type: "integer", minimum: 1 },
                },
            },
        },
        handler: (0, groupController_ts_1.addMemberToGroupController)(new addMember_use_case_ts_1.default(repository)),
    });
    fastify.get("/get/members/:groupID", (0, groupController_ts_1.getGroupWithMembersController)(new getGroupWIthMembers_user_case_ts_1.GetGroupWithMembersUseCase(repository)));
    fastify.get("/get/:memberType", (0, groupController_ts_1.getGroupsListController)(new getGroupList_use_case_ts_1.GetGroupsListUseCase(repository)));
    fastify.get("/me", (0, groupController_ts_1.getMyGroupsController)(new getMyGroups_use_case_ts_1.GetMyGroupsUseCase(repository, images)));
    // UC-403: la propia o, en un grupo ULV, la del superior más cercano.
    fastify.get("/images/:kind/:id", {
        schema: { params: groupImageController_ts_1.imageParamsSchema },
        handler: (0, groupImageController_ts_1.getGroupImageController)(new groupImage_use_case_ts_1.GetGroupImageUseCase(images)),
    });
    fastify.get("/activity", (0, groupController_ts_1.getActivityGroupsController)(new activityGroups_use_case_ts_1.GetActivityGroupsUseCase(repository)));
    fastify.put("/activity", {
        schema: {
            body: {
                type: "object",
                additionalProperties: false,
                required: ["activityGroupID"],
                properties: {
                    activityGroupID: { type: "integer", minimum: 1 },
                },
            },
        },
        handler: (0, groupController_ts_1.setActivityGroupController)(new activityGroups_use_case_ts_1.SetActivityGroupUseCase(repository)),
    });
    fastify.delete("/activity", (0, groupController_ts_1.leaveActivityGroupController)(new activityGroups_use_case_ts_1.LeaveActivityGroupUseCase(repository)));
}
//# sourceMappingURL=groupRoutes.js.map