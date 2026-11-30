// UC-403 (archivo nuevo): imagen de un grupo.

/** "ulv" = SaludULV.Groups · "activity" = SaludULV.ActivityGroups. */
export type GroupImageKind = "ulv" | "activity";

export interface IGroupImageTarget {
    readonly kind: GroupImageKind;
    readonly id: number;
}

/** La imagen que le toca a un grupo: `id` es el grupo del que viene. */
export interface IGroupImageRef extends IGroupImageTarget {
    /** Huella del contenido: si no cambia, no hace falta descargarla de nuevo. */
    readonly version: string;
}

export interface IGroupImageFile extends IGroupImageRef {
    readonly data: Buffer;
}
