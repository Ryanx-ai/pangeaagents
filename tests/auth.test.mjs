import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.BASE_URL;
const app = origin ? `${new URL(origin).origin}/pangea-agents` : "";

test("public-test sessions are retired and cannot be reissued", { skip: !origin }, async () => {
  for (const method of ["GET", "POST", "DELETE"]) {
    const response = await fetch(`${app}/api/access`, {
      method,
      headers: { Cookie: "pangea_demo_session=legacy-session", "Content-Type": "application/json" },
      ...(method === "POST" ? { body: JSON.stringify({ action: "identify", identifier: "retired-test" }) } : {}),
    });
    assert.equal(response.status, 410);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal((await response.json()).authenticated, false);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const cookies = response.headers.getSetCookie();
    assert.equal(cookies.length, 2);
    for (const cookie of cookies) {
      assert.match(cookie, /Max-Age=0/i);
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /Path=\/pangea-agents/i);
    }
  }
});

test("legacy entry paths reach the existing private origin without credentials", { skip: !origin }, async () => {
  for (const path of ["access", "workspace"]) {
    const response = await fetch(`${app}/${path}?token=do-not-forward&next=https://untrusted.example`, {
      redirect: "manual",
      headers: { Cookie: "pangea_demo_session=legacy-session" },
    });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("location"), "https://www.ryancagents.app/");
  }
});
