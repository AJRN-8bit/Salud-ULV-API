// UC-403: imágenes de grupos en memoria para las pruebas de rutas.
import type { IGroupImageRepo } from "../../src/core/application/repositories/repos/groupImages_repo.ts";
import type {
  IGroupImageFile,
  IGroupImageRef,
  IGroupImageTarget,
} from "../../src/core/models/groupImage.ts";

export class FakeGroupImages implements IGroupImageRepo {
  readonly stored = new Map<string, IGroupImageFile>();
  /** Superior de cada grupo ULV, para probar la herencia. */
  constructor(private readonly parents: Record<number, number> = {}) {}

  async targetExists(target: IGroupImageTarget) {
    return target.id < 100;
  }

  async list(): Promise<IGroupImageRef[]> {
    return [...this.stored.values()].map(({ kind, id, version }) => ({ kind, id, version }));
  }

  async find(target: IGroupImageTarget): Promise<IGroupImageRef | null> {
    const image = await this.read(target);
    return image ? { kind: image.kind, id: image.id, version: image.version } : null;
  }

  async read(target: IGroupImageTarget): Promise<IGroupImageFile | null> {
    let id: number | undefined = target.id;
    while (id !== undefined) {
      const image = this.stored.get(`${target.kind}:${id}`);
      if (image) return image;
      id = target.kind === "ulv" ? this.parents[id] : undefined;
    }
    return null;
  }

  async save(target: IGroupImageTarget, data: Buffer, version: string) {
    this.stored.set(`${target.kind}:${target.id}`, { ...target, data, version });
  }

  async remove(target: IGroupImageTarget) {
    return this.stored.delete(`${target.kind}:${target.id}`);
  }
}
