"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.currentPeriods = currentPeriods;
exports.memberTotals = memberTotals;
exports.memberEffort = memberEffort;
exports.groupSeries = groupSeries;
exports.progressSeries = progressSeries;
const toDate = (day) => new Date(`${day}T00:00:00Z`);
const toDay = (date) => date.toISOString().slice(0, 10);
function currentPeriods(today) {
    const date = toDate(today);
    const monday = toDate(today);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
    return {
        week: { start: toDay(monday), end: toDay(sunday) },
        month: { start: toDay(first), end: toDay(last) },
        year: { start: `${date.getUTCFullYear()}-01-01`, end: `${date.getUTCFullYear()}-12-31` },
    };
}
function sum(rows, period) {
    const inside = rows.filter((row) => row.date >= period.start && row.date <= period.end);
    if (inside.length === 0)
        return null;
    return {
        steps: inside[0].type === "walk" ? inside.reduce((total, row) => total + row.steps, 0) : null,
        distance: inside.reduce((total, row) => total + row.distance, 0),
    };
}
function memberTotals(userUUID, rows, types, periods) {
    const own = rows.filter((row) => row.userUUID.toLowerCase() === userUUID.toLowerCase());
    const totals = {};
    for (const type of types) {
        const ofType = own.filter((row) => row.type === type);
        totals[type] = {
            week: sum(ofType, periods.week),
            month: sum(ofType, periods.month),
            year: sum(ofType, periods.year),
        };
    }
    return totals;
}
function effortSum(rows, period) {
    const inside = rows.filter((row) => row.date >= period.start && row.date <= period.end);
    return {
        durationMs: inside.reduce((total, row) => total + row.durationMs, 0),
        calories: inside.reduce((total, row) => total + row.calories, 0),
    };
}
/** Tiempo y calorías de una persona en la semana, el mes y el año, por actividad. */
function memberEffort(userUUID, rows, types, periods) {
    const own = rows.filter((row) => row.userUUID.toLowerCase() === userUUID.toLowerCase());
    const effort = {};
    for (const type of types) {
        const ofType = own.filter((row) => row.type === type);
        effort[type] = {
            week: effortSum(ofType, periods.week),
            month: effortSum(ofType, periods.month),
            year: effortSum(ofType, periods.year),
        };
    }
    return effort;
}
/** Total del grupo por día (para las gráficas); sin datos de cada persona. */
function groupSeries(rows, types) {
    const series = {};
    for (const type of types) {
        const days = new Map();
        for (const row of rows.filter((item) => item.type === type)) {
            const day = days.get(row.date) ?? { date: row.date, steps: type === "walk" ? 0 : null, distance: 0 };
            days.set(row.date, {
                date: row.date,
                steps: day.steps === null ? null : day.steps + row.steps,
                distance: day.distance + row.distance,
            });
        }
        series[type] = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
    }
    return series;
}
/** Lo que va en las series: por día (semana y mes) y por mes (año). */
function progressSeries(rows, types, { week, month, year }) {
    // La semana puede empezar en el mes (o el año) anterior y terminar en el siguiente.
    const start = week.start < month.start ? week.start : month.start;
    const end = week.end > month.end ? week.end : month.end;
    return {
        series: groupSeries(rows.filter((row) => row.date >= start && row.date <= end), types),
        monthlySeries: groupSeries(rows
            .filter((row) => row.date >= year.start && row.date <= year.end)
            .map((row) => ({ ...row, date: `${row.date.slice(0, 7)}-01` })), types),
    };
}
//# sourceMappingURL=progressPeriods.js.map