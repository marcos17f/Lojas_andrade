// node infra/acordador/horario.test.mjs
import assert from "node:assert/strict";
import { dentroDoHorario, diaBrasilia, minutosBrasilia } from "./src/index.js";

const utc = (h, m, dia = 24) => new Date(Date.UTC(2026, 11, dia, h, m));
assert.equal(minutosBrasilia(utc(10, 30)), 7 * 60 + 30, "10:30 UTC = 07:30 em Brasília");
assert.equal(minutosBrasilia(utc(2, 0)), 23 * 60, "02:00 UTC = 23:00 do dia anterior");
assert.equal(dentroDoHorario(utc(10, 29)), false, "07:29 ainda dorme");
assert.equal(dentroDoHorario(utc(10, 30)), true, "07:30 acorda");
assert.equal(dentroDoHorario(utc(0, 59)), true, "21:59 ainda acordada");
assert.equal(dentroDoHorario(utc(1, 0)), false, "22:00 para de acordar");
assert.equal(dentroDoHorario(utc(6, 0)), false, "03:00 dorme");
// 26/12/2026 é sábado, 27/12 é domingo
assert.equal(dentroDoHorario(utc(15, 0, 26)), true, "sábado 12:00 acorda");
assert.equal(dentroDoHorario(utc(0, 30, 27)), true, "sábado 21:30 em Brasília (já domingo em UTC) ainda acordada");
assert.equal(diaBrasilia(utc(0, 30, 27)), 6, "00:30 UTC de domingo ainda é sábado em Brasília");
assert.equal(dentroDoHorario(utc(15, 0, 27)), false, "domingo 12:00 dorme");
assert.equal(dentroDoHorario(utc(10, 30, 28)), true, "segunda 07:30 volta a acordar");
console.log("ok");
