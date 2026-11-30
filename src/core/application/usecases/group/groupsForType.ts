// Organigrama: el árbol mezcla tipos (las escuelas, de estudiantes, cuelgan de
// un departamento de empleados). A cada tipo de miembro se le entrega solo lo
// suyo, colgado de su superior más cercano del mismo tipo (o como raíz).
import type { IGroup } from "../../../models/groups.ts";

export function groupsForType(tree: IGroup[], typeID: number): IGroup[] {
  // Grupos por id, para subir por la jerarquía.
  const byID = new Map(tree.map((group) => [group.groupID, group]));

  // Salta los superiores de otro tipo hasta encontrar uno del mismo.
  const parentOfSameType = (group: IGroup): number | null => {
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
