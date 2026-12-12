import assert from "node:assert/strict";
import test from "node:test";
import { openDatabase, seedLocations } from "../src/db.js";
import { createApp } from "../src/app.js";
import { createWeatherService } from "../src/weather.js";

test("weather service fetches Open-Meteo campus conditions and caches results", async (t) => {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  t.after(() => db.close());

  let fetches = 0;
  const getWeather = createWeatherService(db, {
    ttlMs: 60000,
    fetcher: async (url) => {
      fetches++;
      assert.match(url, /api\.open-meteo\.com\/v1\/forecast/);
      return Response.json({
        current: {
          temperature_2m: 48.4,
          wind_speed_10m: 6.2,
          precipitation: 0.05,
          weather_code: 61,
          time: "2026-12-11T11:00",
        },
      });
    },
  });

  const first = await getWeather("uw-tacoma");
  const second = await getWeather("uw-tacoma");
  assert.equal(fetches, 1);
  assert.equal(first.schoolId, "uw-tacoma");
  assert.equal(first.temperatureF, 48.4);
  assert.equal(first.condition, "Slight rain");
  assert.equal(first.source, "open-meteo");
  assert.deepEqual(second, first);

  await assert.rejects(() => getWeather("unknown-campus"), (err) => err.status === 404);
});

test("weather service fails with 503 when Open-Meteo errors or returns incomplete data", async (t) => {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  t.after(() => db.close());

  const failing = createWeatherService(db, {
    ttlMs: 0,
    fetcher: async () => {
      throw new Error("network down");
    },
  });
  await assert.rejects(
    () => failing("uw-bothell"),
    (err) => err.status === 503 && err.code === "EXTERNAL_API_UNAVAILABLE",
  );

  const malformed = createWeatherService(db, {
    ttlMs: 0,
    fetcher: async () => Response.json({ current: {} }),
  });
  await assert.rejects(
    () => malformed("uw-seattle"),
    (err) => err.status === 503 && err.code === "EXTERNAL_API_UNAVAILABLE",
  );
});

test("GET /api/weather exposes campus weather through Express", async (t) => {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  t.after(() => db.close());

  const app = createApp({
    db,
    weatherFetcher: async () =>
      Response.json({
        current: {
          temperature_2m: 44.1,
          wind_speed_10m: 4.0,
          precipitation: 0,
          weather_code: 2,
          time: "2026-12-11T11:00",
        },
      }),
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once("listening", resolve));

  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/weather?schoolId=uw-tacoma`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.schoolId, "uw-tacoma");
  assert.equal(body.condition, "Partly cloudy");
  assert.equal(body.source, "open-meteo");
});
