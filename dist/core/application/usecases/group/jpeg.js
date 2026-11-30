"use strict";
// UC-403 (archivo nuevo): revisión de la imagen recibida. La web ya la convierte,
// pero aquí no se confía en eso: se comprueba que sea un JPG con las medidas
// permitidas y se le quitan los metadatos (ubicación, cámara, comentarios).
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasValidSize = exports.MAX_IMAGE_BYTES = void 0;
exports.cleanJpeg = cleanJpeg;
exports.MAX_IMAGE_BYTES = 400 * 1024;
const MIN_WIDTH = 320;
const MAX_WIDTH = 1280;
// APP1 (EXIF y XMP), APP3–APP13 (entre ellos IPTC), APP15 y comentarios. Se
// conservan APP0 (JFIF), APP2 (perfil de color) y APP14 (Adobe).
const isMetadata = (marker) => marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);
// SOF0–SOF15, salvo DHT (C4), JPG (C8) y DAC (CC).
const isFrame = (marker) => marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
/** El JPG sin metadatos y sus medidas; null si no es un JPG completo. */
function cleanJpeg(input) {
    const length = input.length;
    if (length < 4 || input[0] !== 0xff || input[1] !== 0xd8)
        return null;
    if (input[length - 2] !== 0xff || input[length - 1] !== 0xd9)
        return null;
    const parts = [input.subarray(0, 2)];
    let width = 0;
    let height = 0;
    let offset = 2;
    while (offset + 4 <= length) {
        if (input[offset] !== 0xff)
            return null;
        const marker = input[offset + 1];
        if (marker === 0xff) {
            offset += 1; // relleno entre segmentos
            continue;
        }
        const size = input.readUInt16BE(offset + 2);
        const end = offset + 2 + size;
        if (size < 2 || end > length)
            return null;
        if (marker === 0xda) {
            // Inicio de los datos comprimidos: lo que sigue se copia tal cual.
            if (!width || !height)
                return null;
            parts.push(input.subarray(offset));
            return { data: Buffer.concat(parts), width, height };
        }
        if (isFrame(marker)) {
            if (size < 7)
                return null;
            height = input.readUInt16BE(offset + 5);
            width = input.readUInt16BE(offset + 7);
        }
        if (!isMetadata(marker))
            parts.push(input.subarray(offset, end));
        offset = end;
    }
    return null;
}
/** Horizontal 16:9 (con 2 px de margen por el redondeo) y de tamaño razonable. */
const hasValidSize = ({ width, height }) => width >= MIN_WIDTH && width <= MAX_WIDTH && Math.abs((width * 9) / 16 - height) <= 2;
exports.hasValidSize = hasValidSize;
//# sourceMappingURL=jpeg.js.map