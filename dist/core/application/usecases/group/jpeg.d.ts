export declare const MAX_IMAGE_BYTES: number;
export interface ICleanJpeg {
    data: Buffer;
    width: number;
    height: number;
}
/** El JPG sin metadatos y sus medidas; null si no es un JPG completo. */
export declare function cleanJpeg(input: Buffer): ICleanJpeg | null;
/** Horizontal 16:9 (con 2 px de margen por el redondeo) y de tamaño razonable. */
export declare const hasValidSize: ({ width, height }: ICleanJpeg) => boolean;
//# sourceMappingURL=jpeg.d.ts.map