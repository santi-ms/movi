import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApiUrl as passengerUrl } from "../../mobile/src/lib/api-url.js";
import { resolveApiUrl as driverUrl } from "../../driver/src/lib/api-url.js";

for (const [app, resolveApiUrl] of [["pasajero", passengerUrl], ["conductor", driverUrl]] as const) {
  test(`${app}: distribución exige HTTPS público y configuración explícita`, () => {
    assert.equal(resolveApiUrl({ value: "https://movi-kodo-lab.vercel.app/", development: false }), "https://movi-kodo-lab.vercel.app");
    for (const value of [undefined, "http://api.example", "https://localhost", "https://192.168.1.1", "https://[::1]", "https://user:pass@api.example", "https://api.example?token=x", "not-a-url"]) {
      assert.throws(() => resolveApiUrl({ value, development: false }));
    }
  });
  test(`${app}: desarrollo admite LAN y resuelve hostUri sin cortar IPv6`, () => {
    assert.equal(resolveApiUrl({ development: true, hostUri: "192.168.1.5:8081" }), "http://192.168.1.5:8787");
    assert.equal(resolveApiUrl({ development: true, hostUri: "[::1]:8081" }), "http://[::1]:8787");
    assert.equal(resolveApiUrl({ development: true }), "http://localhost:8787");
  });
}
