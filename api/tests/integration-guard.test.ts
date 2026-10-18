import assert from "node:assert/strict";
import { test } from "node:test";
import { assertIntegrationTarget } from "../scripts/lib/integration-guard.js";

const target = { branchId: "br-test", hostname: "ep-test.example", databaseName: "movi" };
const source = { MOVI_ENV: "test", DATABASE_URL: "postgres://u:p@ep-test-pooler.example/movi", TEST_BRANCH_ID: "br-test", TEST_DATABASE_HOST: "ep-test.example" };
test("admite solo la rama fijada y normaliza host pooled", () => {
  assert.equal(assertIntegrationTarget(source, ["postgres://u:p@ep-main.example/movi"], target), "ep-test.example");
});
test("rechaza base principal incluso con variante pooled y sin imprimir contraseña", () => {
  assert.throws(() => assertIntegrationTarget(source, ["postgres://u:secret@ep-test.example/movi"], target), /base de desarrollo\/producción/);
});
test("rechaza destinos manipulados, rama incorrecta y entorno remoto/producción", () => {
  for (const override of [{ MOVI_ENV: "production" }, { NODE_ENV: "production" }, { VERCEL_ENV: "preview" }, { TEST_BRANCH_ID: "br-main" }, { TEST_DATABASE_HOST: "ep-other.example" }, { DATABASE_URL: "postgres://u:p@ep-main.example/movi" }, { DATABASE_URL: "postgres://u:p@ep-test.example/copied-data" }]) {
    assert.throws(() => assertIntegrationTarget({ ...source, ...override }, [], target));
  }
});
