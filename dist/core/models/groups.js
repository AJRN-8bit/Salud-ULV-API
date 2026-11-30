"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Group = void 0;
class Group {
    groupID;
    name;
    description;
    // readonly building?: string;
    members;
    parentGroupID;
    typeID;
    levelName;
    isJoinable;
    constructor(name, description, 
    // building: string,
    members = [], groupID, position = {}) {
        this.name = name;
        this.description = description;
        // this.building = building;
        this.members = members;
        this.groupID = groupID;
        this.parentGroupID = position.parentGroupID;
        this.typeID = position.typeID;
        this.levelName = position.levelName;
        this.isJoinable = position.isJoinable;
    }
}
exports.Group = Group;
//# sourceMappingURL=groups.js.map