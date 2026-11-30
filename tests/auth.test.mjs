import assert from "node:assert/strict";
import test from "node:test";

// Start Next with the same DEMO_ACCESS_ID/CODE first, then set BASE_URL to its origin.
// Tests never hard-code public-test credentials or emit cookie values.
const origin = process.env.BASE_URL;
const identifier = process.env.DEMO_ACCESS_ID;
const code = process.env.DEMO_ACCESS_CODE;
const ready = Boolean(origin && identifier && code);
const url = `${origin}/pangea-agents/api/access`;
const cookie = (response, name) =>
  response.headers
    .getSetCookie()
    .find((value) => value.startsWith(`${name}=`))
    ?.split(";")[0] ?? "";
const post = (body, cookies = "", overrides = {}) =>
  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Cookie: cookies,
      ...overrides,
    },
    body: JSON.stringify(body),
  });

test(
  "demo access rejects bypasses, signs both steps, and logs out",
  { skip: !ready },
  async () => {
    const anonymous = await fetch(url);
    assert.deepEqual(await anonymous.json(), { authenticated: false });
    assert.match(anonymous.headers.get("cache-control"), /no-store/);
    assert.equal((await post({ action: "verify", code })).status, 401);
    assert.equal(
      (
        await post({ action: "identify", identifier }, "", {
          Origin: "https://untrusted.example",
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await post({ action: "identify", identifier }, "", {
          "Content-Type": "text/plain",
        })
      ).status,
      403,
    );
    assert.equal(
      (await post({ action: "identify", identifier: "incorrect" })).status,
      401,
    );
    assert.equal(
      (await post({ action: "identify", identifier: "x".repeat(2000) })).status,
      400,
    );

    const identified = await post({ action: "identify", identifier });
    assert.equal(identified.status, 200);
    assert.deepEqual(await identified.json(), { step: "verify" });
    const challenge = cookie(identified, "pangea_demo_challenge");
    assert.ok(challenge);
    const challengeHeader = identified.headers.getSetCookie().join(";");
    assert.match(challengeHeader, /HttpOnly/i);
    assert.match(challengeHeader, /SameSite=strict/i);
    assert.match(challengeHeader, /Path=\/pangea-agents/i);
    assert.equal(
      (await post({ action: "verify", code: "incorrect" }, challenge)).status,
      401,
    );
    assert.equal(
      (await post({ action: "verify", code }, `${challenge}tampered`)).status,
      401,
    );
    const challengeAsSession = challenge.replace(
      "pangea_demo_challenge=",
      "pangea_demo_session=",
    );
    assert.deepEqual(
      await (
        await fetch(url, { headers: { Cookie: challengeAsSession } })
      ).json(),
      { authenticated: false },
    );

    const verified = await post({ action: "verify", code }, challenge);
    assert.equal(verified.status, 200);
    assert.deepEqual(await verified.json(), { authenticated: true });
    const session = cookie(verified, "pangea_demo_session");
    assert.ok(session);
    const authenticated = await fetch(url, { headers: { Cookie: session } });
    assert.deepEqual(await authenticated.json(), { authenticated: true });
    assert.deepEqual(
      await (
        await fetch(url, { headers: { Cookie: `${session}tampered` } })
      ).json(),
      { authenticated: false },
    );
    const logout = await fetch(url, {
      method: "DELETE",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: session,
      },
    });
    assert.equal(logout.status, 200);
    assert.deepEqual(await logout.json(), { authenticated: false });
    assert.equal(
      logout.headers.getSetCookie().filter((value) => /Max-Age=0/i.test(value))
        .length,
      2,
    );
  },
);
