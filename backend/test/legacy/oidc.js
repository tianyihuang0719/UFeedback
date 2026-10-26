import * as oidc from "openid-client";
import {
  createUser,
  createSession,
  hashToken,
  newToken,
  publicUser,
} from "../../src/auth.js";
import { fail } from "../../src/errors.js";
export function createOIDC(db, { env = process.env, client = oidc } = {}) {
  const enabled = Boolean(
    env.OIDC_ISSUER &&
    env.OIDC_CLIENT_ID &&
    env.OIDC_CLIENT_SECRET &&
    env.OIDC_CALLBACK_URL &&
    env.PUBLIC_APP_URL,
  );
  let configuration;
  const secure = env.NODE_ENV === "production";
  const cookieName = secure ? "__Host-ufeedback_login" : "ufeedback_login";
  const cookie = (value, age) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? "; Secure" : ""}`;
  async function config() {
    if (!enabled)
      fail(
        503,
        "OIDC_NOT_CONFIGURED",
        "School or third-party sign-in is not configured. Use a local account.",
      );
    if (!configuration) {
      const issuer = new URL(env.OIDC_ISSUER);
      const callback = new URL(env.OIDC_CALLBACK_URL);
      if (
        issuer.protocol !== "https:" ||
        (secure && callback.protocol !== "https:")
      )
        fail(
          500,
          "OIDC_CONFIGURATION",
          "OIDC requires a secure issuer and production callback.",
        );
      configuration = await client.discovery(
        issuer,
        env.OIDC_CLIENT_ID,
        env.OIDC_CLIENT_SECRET,
      );
      client.enableNonRepudiationChecks(configuration);
    }
    return configuration;
  }
  return {
    enabled,
    label: env.OIDC_LABEL || "School / Google / Microsoft",
    async start() {
      const cfg = await config();
      const state = client.randomState(),
        nonce = client.randomNonce(),
        verifier = client.randomPKCECodeVerifier(),
        browser = newToken();
      await db
        .prepare("DELETE FROM oidc_flows WHERE expires_at<=?")
        .run(new Date().toISOString());
      await db
        .prepare(
          "INSERT INTO oidc_flows(state_hash,browser_hash,verifier,nonce,expires_at) VALUES (?,?,?,?,?)",
        )
        .run(
          hashToken(state),
          hashToken(browser),
          verifier,
          nonce,
          new Date(Date.now() + 600000).toISOString(),
        );
      const url = client.buildAuthorizationUrl(cfg, {
        redirect_uri: env.OIDC_CALLBACK_URL,
        scope: "openid email profile",
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
        state,
        nonce,
      });
      return {
        url: url.href,
        cookie: cookie(browser, 600),
      };
    },
    async callback(query, cookieHeader = "") {
      const cfg = await config();
      if (typeof query.state !== "string" || typeof query.code !== "string")
        fail(400, "OIDC_CALLBACK", "Missing sign-in response.");
      const browser = cookieHeader
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith(`${cookieName}=`))
        ?.slice(cookieName.length + 1);
      const flow = await db
        .prepare("SELECT * FROM oidc_flows WHERE state_hash=? AND expires_at>?")
        .get(hashToken(query.state), new Date().toISOString());
      if (!flow || !browser || hashToken(browser) !== flow.browser_hash)
        fail(
          400,
          "OIDC_STATE",
          "Sign-in expired or was started in another browser.",
        );
      await db
        .prepare("DELETE FROM oidc_flows WHERE state_hash=?")
        .run(flow.state_hash);
      const current = new URL(env.OIDC_CALLBACK_URL);
      current.searchParams.set("state", query.state);
      current.searchParams.set("code", query.code);
      const tokens = await client.authorizationCodeGrant(cfg, current, {
        pkceCodeVerifier: flow.verifier,
        expectedState: query.state,
        expectedNonce: flow.nonce,
        idTokenExpected: true,
      });
      const claims = tokens.claims();
      if (!claims?.sub || claims.iss !== env.OIDC_ISSUER)
        fail(
          401,
          "OIDC_IDENTITY",
          "The identity provider returned invalid claims.",
        );
      const identity = await db
        .prepare(
          "SELECT u.* FROM external_identities e JOIN users u ON u.id=e.user_id WHERE issuer=? AND subject=?",
        )
        .get(claims.iss, claims.sub);
      let user = identity ? publicUser(identity) : null;
      if (!user) {
        // Domain membership alone never grants privileged roles or links a local account.
        const allowed = (env.OIDC_ALLOWED_DOMAINS || "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const issuerURL = new URL(env.OIDC_ISSUER);
        const trustedTenantUPN =
          env.OIDC_TRUST_TENANT_UPN === "1" &&
          allowed.length > 0 &&
          issuerURL.hostname === "login.microsoftonline.com" &&
          issuerURL.pathname === `/${env.OIDC_TENANT_ID}/v2.0` &&
          claims.tid === env.OIDC_TENANT_ID &&
          typeof claims.preferred_username === "string";
        const email =
          claims.email_verified === true && typeof claims.email === "string"
            ? claims.email
            : trustedTenantUPN
              ? claims.preferred_username
              : null;
        if (!email)
          fail(
            403,
            "OIDC_EMAIL_UNVERIFIED",
            "A verified email or explicitly configured school identity claim is required.",
          );
        if (
          allowed.length &&
          !allowed.includes(email.split("@")[1]?.toLowerCase())
        )
          fail(
            403,
            "OIDC_DOMAIN",
            "This school account domain is not allowed.",
          );
        if (
          await db
            .prepare("SELECT id FROM users WHERE email=?")
            .get(email.toLowerCase())
        )
          fail(
            409,
            "OIDC_ACCOUNT_EXISTS",
            "A local account already uses this email. Sign in locally; automatic account linking is disabled.",
          );
        user = await createUser(
          db,
          {
            email,
            username: `oidc_${hashToken(claims.iss + ":" + claims.sub).slice(0, 32)}`,
            displayName: String(claims.name || email).slice(0, 80),
            password: newToken(),
          },
          { privileged: true },
        );
        await db
          .prepare(
            "INSERT INTO external_identities(issuer,subject,user_id) VALUES (?,?,?)",
          )
          .run(claims.iss, claims.sub, user.id);
      }
      const code = newToken();
      await db
        .prepare("DELETE FROM login_exchanges WHERE expires_at<=?")
        .run(new Date().toISOString());
      await db
        .prepare(
          "INSERT INTO login_exchanges(token_hash,user_id,expires_at) VALUES (?,?,?)",
        )
        .run(
          hashToken(code),
          user.id,
          new Date(Date.now() + 60000).toISOString(),
        );
      const destination = new URL(env.PUBLIC_APP_URL);
      destination.hash = `/auth/callback?code=${encodeURIComponent(code)}`;
      return {
        url: destination.href,
        cookie: cookie("", 0),
      };
    },
    async exchange(code, hours) {
      if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code))
        fail(400, "OIDC_EXCHANGE", "Invalid one-time login code.");
      const row = await db
        .prepare(
          "SELECT * FROM login_exchanges WHERE token_hash=? AND expires_at>?",
        )
        .get(hashToken(code), new Date().toISOString());
      if (!row)
        fail(401, "OIDC_EXCHANGE", "Login code expired or was already used.");
      await db
        .prepare("DELETE FROM login_exchanges WHERE token_hash=?")
        .run(hashToken(code));
      const user = publicUser(
        await db.prepare("SELECT * FROM users WHERE id=?").get(row.user_id),
      );
      return {
        user,
        ...(await createSession(db, user.id, hours)),
      };
    },
  };
}
