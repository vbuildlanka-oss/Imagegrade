// Exercises the /api/upscale handler's Replicate flow with a mocked fetch,
// so the request building, polling, and error handling are validated without
// a real token or network. Run with: node --experimental-strip-types
import handler from "../api/upscale.ts";

const CREATE_URL =
  "https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions";
const IMG = "data:image/png;base64,AAAA";

type Json = Record<string, unknown>;

function mockRes() {
  const state: { code: number; body: Json } = { code: 0, body: {} };
  const res = {
    status(code: number) {
      state.code = code;
      return res;
    },
    json(body: Json) {
      state.body = body;
      return res;
    },
    _state: state,
  };
  return res;
}

function mockFetch(map: Record<string, () => unknown>) {
  return async (url: string) => {
    const key = url === CREATE_URL ? "create" : "poll";
    const payload = map[key]();
    return payload as Response;
  };
}

function ok(payload: Json) {
  return { ok: true, status: 200, json: async () => payload };
}

let failures = 0;
function check(name: string, cond: boolean, detail?: unknown) {
  if (cond) {
    console.log(`PASS ${name}`);
  } else {
    failures++;
    console.error(`FAIL ${name}`, detail ?? "");
  }
}

async function run() {
  const originalFetch = globalThis.fetch;

  // 1. Success via synchronous Prefer: wait.
  process.env.REPLICATE_API_TOKEN = "test-token";
  globalThis.fetch = mockFetch({
    create: () => ok({ id: "1", status: "succeeded", output: "https://img/a.png" }),
    poll: () => ok({}),
  }) as typeof fetch;
  let res = mockRes();
  await handler({ method: "POST", body: { image: IMG, scale: 4 } } as never, res as never);
  check("sync success returns 200 + output",
    res._state.code === 200 && res._state.body.output === "https://img/a.png",
    res._state);

  // 2. Success via polling (create returns processing, poll succeeds).
  globalThis.fetch = mockFetch({
    create: () => ok({ id: "2", status: "processing", urls: { get: "https://poll/2" } }),
    poll: () => ok({ id: "2", status: "succeeded", output: ["https://img/b.png"] }),
  }) as typeof fetch;
  res = mockRes();
  await handler({ method: "POST", body: { image: IMG, scale: 2 } } as never, res as never);
  check("poll success returns 200 + first output",
    res._state.code === 200 && res._state.body.output === "https://img/b.png",
    res._state);

  // 3. Missing token -> 500.
  delete process.env.REPLICATE_API_TOKEN;
  res = mockRes();
  await handler({ method: "POST", body: { image: IMG } } as never, res as never);
  check("missing token returns 500", res._state.code === 500, res._state);

  // 4. Wrong method -> 405.
  process.env.REPLICATE_API_TOKEN = "test-token";
  res = mockRes();
  await handler({ method: "GET" } as never, res as never);
  check("GET returns 405", res._state.code === 405, res._state);

  // 5. Missing/invalid image -> 400.
  res = mockRes();
  await handler({ method: "POST", body: { image: "not-a-data-url" } } as never, res as never);
  check("invalid image returns 400", res._state.code === 400, res._state);

  // 6. Replicate error response -> surfaced as 500.
  globalThis.fetch = mockFetch({
    create: () => ({ ok: false, status: 422, json: async () => ({ detail: "bad input" }) }),
    poll: () => ok({}),
  }) as typeof fetch;
  res = mockRes();
  await handler({ method: "POST", body: { image: IMG } } as never, res as never);
  check("replicate error surfaced",
    res._state.code === 500 && String(res._state.body.error).includes("bad input"),
    res._state);

  globalThis.fetch = originalFetch;

  if (failures > 0) {
    console.error(`\n${failures} check(s) failed.`);
    process.exit(1);
  }
  console.log("\nAll API handler checks passed.");
}

run();
