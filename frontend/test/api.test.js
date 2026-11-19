import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  MAX_PHOTO_BYTES,
  PHOTO_TOO_LARGE_MESSAGE,
  api,
  photoBlob,
  uploadPhoto,
} from "../src/lib/api.js";

let calls;
let sessionEvents;

function respondWith(response) {
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return response;
  };
}

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const text = (status, body) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

const photo = (size) =>
  new File([new Uint8Array(size)], "photo.png", { type: "image/png" });

async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail("expected the call to reject");
}

beforeEach(() => {
  calls = [];
  sessionEvents = [];
  globalThis.window = new EventTarget();
  globalThis.window.addEventListener("ufeedback:session-expired", (event) =>
    sessionEvents.push(event.detail),
  );
});

afterEach(() => {
  delete globalThis.fetch;
  delete globalThis.window;
});

test("uploadPhoto refuses a photo over the limit without contacting the server", async () => {
  respondWith(json(201, {}));
  const error = await rejection(uploadPhoto("r1", photo(MAX_PHOTO_BYTES + 1)));
  assert.ok(error instanceof ApiError);
  assert.equal(error.message, PHOTO_TOO_LARGE_MESSAGE);
  assert.equal(error.status, 413);
  assert.equal(error.code, "PHOTO_TOO_LARGE");
  assert.equal(calls.length, 0);
});

test("uploadPhoto sends a photo exactly at the limit", async () => {
  respondWith(json(201, { id: "p1" }));
  assert.deepEqual(await uploadPhoto("r1", photo(MAX_PHOTO_BYTES)), {
    id: "p1",
  });
  assert.equal(calls.length, 1);
});

test("uploadPhoto posts the file with session and tracking headers", async () => {
  respondWith(json(201, { id: "p1" }));
  await uploadPhoto("r1", photo(10), { token: "t1", trackingToken: "k1" });
  const [{ url, options }] = calls;
  assert.equal(url, "/api/reports/r1/photos");
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, "Bearer t1");
  assert.equal(options.headers["X-Tracking-Token"], "k1");
  assert.equal(options.body.get("photo").name, "photo.png");
});

test("uploadPhoto turns a plain-text 413 from the host into the photo size message", async () => {
  respondWith(text(413, "Request Entity Too Large"));
  const error = await rejection(uploadPhoto("r1", photo(10)));
  assert.ok(error instanceof ApiError);
  assert.equal(error.message, PHOTO_TOO_LARGE_MESSAGE);
  assert.equal(error.status, 413);
  assert.equal(error.code, "PAYLOAD_TOO_LARGE");
});

test("uploadPhoto keeps the server's own JSON error", async () => {
  respondWith(
    json(413, {
      error: {
        code: "INVALID_UPLOAD",
        message: "Upload one photo under 3 MB with no extra fields.",
      },
    }),
  );
  const error = await rejection(uploadPhoto("r1", photo(10)));
  assert.equal(
    error.message,
    "Upload one photo under 3 MB with no extra fields.",
  );
  assert.equal(error.code, "INVALID_UPLOAD");
});

test("uploadPhoto falls back to a generic message when the JSON error has none", async () => {
  respondWith(json(400, { error: { code: "INVALID_UPLOAD" } }));
  const error = await rejection(uploadPhoto("r1", photo(10)));
  assert.equal(error.message, "Photo upload failed.");
  assert.equal(error.code, "INVALID_UPLOAD");
});

test("uploadPhoto reports a non-JSON gateway error as an unexpected response", async () => {
  respondWith(text(502, "Bad Gateway"));
  const error = await rejection(uploadPhoto("r1", photo(10)));
  assert.equal(error.status, 502);
  assert.equal(error.code, "INVALID_RESPONSE");
});

test("uploadPhoto signals an expired session on 401", async () => {
  respondWith(json(401, { error: { code: "UNAUTHENTICATED", message: "x" } }));
  await rejection(uploadPhoto("r1", photo(10), { token: "t1" }));
  assert.deepEqual(sessionEvents, [{ token: "t1" }]);
});

test("api returns parsed JSON on success", async () => {
  respondWith(json(200, { items: [] }));
  assert.deepEqual(await api("/schools"), { items: [] });
  assert.equal(calls[0].url, "/api/schools");
});

test("api sends a JSON body with auth headers", async () => {
  respondWith(json(201, { ok: true }));
  await api("/reports", {
    method: "POST",
    body: { rating: 3 },
    token: "t1",
    trackingToken: "k1",
  });
  const { options } = calls[0];
  assert.equal(options.headers["Content-Type"], "application/json");
  assert.equal(options.headers.Authorization, "Bearer t1");
  assert.equal(options.headers["X-Tracking-Token"], "k1");
  assert.equal(options.body, JSON.stringify({ rating: 3 }));
});

test("api leaves out Content-Type and body when there is no body", async () => {
  respondWith(json(200, {}));
  await api("/meta");
  assert.equal(calls[0].options.headers["Content-Type"], undefined);
  assert.equal(calls[0].options.body, undefined);
});

test("api returns null for 204", async () => {
  respondWith(new Response(null, { status: 204 }));
  assert.equal(await api("/auth/logout", { method: "POST" }), null);
});

test("api reports a non-JSON success as an unexpected response", async () => {
  respondWith(text(200, "<html></html>"));
  const error = await rejection(api("/meta"));
  assert.equal(error.code, "INVALID_RESPONSE");
  assert.equal(error.status, 200);
});

test("api turns a plain-text 413 into a size message", async () => {
  respondWith(text(413, "Request Entity Too Large"));
  const error = await rejection(api("/reports", { method: "POST", body: {} }));
  assert.equal(error.message, "The request is too large.");
  assert.equal(error.code, "PAYLOAD_TOO_LARGE");
});

test("api uses the server's JSON error message and code", async () => {
  respondWith(
    json(409, { error: { code: "CONFLICT", message: "Username taken." } }),
  );
  const error = await rejection(api("/auth/register", { method: "POST", body: {} }));
  assert.equal(error.message, "Username taken.");
  assert.equal(error.code, "CONFLICT");
  assert.equal(error.status, 409);
});

test("api falls back to a generic message for a JSON error without one", async () => {
  respondWith(json(500, {}));
  const error = await rejection(api("/meta"));
  assert.equal(error.message, "The request failed.");
  assert.equal(error.code, undefined);
  assert.equal(error.status, 500);
});

test("api signals an expired session on 401 only when a token was sent", async () => {
  respondWith(json(401, { error: { code: "UNAUTHENTICATED", message: "x" } }));
  await rejection(api("/auth/me", { token: "t1" }));
  await rejection(api("/auth/me"));
  assert.deepEqual(sessionEvents, [{ token: "t1" }]);
});

test("photoBlob sends auth headers and returns the blob", async () => {
  respondWith(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
  const blob = await photoBlob("p1", { token: "t1", trackingToken: "k1" });
  assert.equal(blob.size, 3);
  assert.equal(calls[0].url, "/api/photos/p1");
  assert.equal(calls[0].options.headers.Authorization, "Bearer t1");
  assert.equal(calls[0].options.headers["X-Tracking-Token"], "k1");
});

test("photoBlob throws when the photo cannot be loaded", async () => {
  respondWith(text(404, "Not found"));
  await assert.rejects(photoBlob("p1"), /Photo could not be loaded/);
});
