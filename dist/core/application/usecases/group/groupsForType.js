"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.groupsForType = groupsForType;
function groupsForType(tree, typeID) {
    // Grupos por id, para subir por la jerarquía.
    const byID = new Map(tree.map((group) => [group.groupID, group]));
    // Salta los superiores de otro tipo hasta encontrar uno del mismo.
    const parentOfSameType = (group) => {
        let parent = byID.get(group.parentGroupID ?? undefined);
        while (parent && parent.typeID !== typeID) {
            parent = byID.get(parent.parentGroupID ?? undefined);
        }
        return parent?.groupID ?? null;
    };
    // Solo los grupos del tipo pedido, con su padre ajustado.
    return tree
        .filter((group) => group.typeID === typeID)
        .map((group) => ({ ...group, parentGroupID: parentOfSameType(group) }));
}
//# sourceMappingURL=groupsForType.js.map