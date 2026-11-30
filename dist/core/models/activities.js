"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTIVITY_TYPES = void 0;
exports.hasPlausibleSpeed = hasPlausibleSpeed;
exports.ACTIVITY_TYPES = ["walk", "running", "cycling"];
// Los mismos topes con los que la app filtra el GPS (m/s). El margen evita
// rechazar por redondeos o por la distancia estimada con pasos.
const MAXIMUM_SPEED = { walk: 3.2, running: 8.5, cycling: 22 };
const SPEED_MARGIN = 1.1;
function hasPlausibleSpeed(type, activity) {
    if (activity.distance === 0)
        return true;
    if (activity.durationMs <= 0)
        return false;
    const average = activity.distance / (activity.durationMs / 1000);
    return average <= MAXIMUM_SPEED[type] * SPEED_MARGIN;
}
//# sourceMappingURL=activities.js.map