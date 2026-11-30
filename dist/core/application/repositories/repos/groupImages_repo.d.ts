import type { IGroupImageFile, IGroupImageRef, IGroupImageTarget } from "../../../models/groupImage.ts";
export interface IGroupImageRepo {
    /** true si el grupo existe y está activo. */
    targetExists(target: IGroupImageTarget): Promise<boolean>;
    /** Las imágenes propias de todos los grupos (sin el contenido). */
    list(): Promise<IGroupImageRef[]>;
    /**
     * La imagen que le toca al grupo: la propia o, en un grupo ULV, la de su
     * superior más cercano que tenga una. null si no hay.
     */
    find(target: IGroupImageTarget): Promise<IGroupImageRef | null>;
    /** Igual que find, con el contenido. */
    read(target: IGroupImageTarget): Promise<IGroupImageFile | null>;
    /** Guarda o reemplaza la imagen propia del grupo. */
    save(target: IGroupImageTarget, data: Buffer, version: string): Promise<void>;
    /** false si el grupo no tenía imagen propia. */
    remove(target: IGroupImageTarget): Promise<boolean>;
}
//# sourceMappingURL=groupImages_repo.d.ts.map