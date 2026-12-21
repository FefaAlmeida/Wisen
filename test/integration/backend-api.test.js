import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { buildApp } from "../../backend/src/app.js";
import { createPool } from "../../backend/src/database/index.js";
import { createQueue } from "../../backend/src/queue/index.js";

const operationsToken = process.env.TEST_OPERATIONS_TOKEN;
const pool = createPool(process.env.TEST_DATABASE_URL);
const config = {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:3000",
  PORT: 8080,
  MODEL_CACHE_DIR: "/tmp/wisen-test-models",
  AI_DAILY_USER_LIMIT: 57,
  OPERATIONS_TOKEN: operationsToken,
};
let boss;
let app;
let nextRegistrationIp = 40;

function remoteIp(id) {
  return `10.20.0.${id}`;
}

function headersFor(_id, extra = {}) {
  return { ...extra };
}

function cookieFrom(response) {
  const header = response.headers["set-cookie"];
  const value = Array.isArray(header) ? header[0] : header;
  assert.ok(value, "resposta deveria definir o cookie de sessão");
  return value.split(";", 1)[0];
}

async function register({ email = `user-${randomUUID()}@example.test`, name = "Pessoa" } = {}) {
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: remoteIp(nextRegistrationIp++),
    payload: { name, email, password: "senha-de-teste-segura" },
  });
  assert.equal(response.statusCode, 201, response.body);
  return { response, body: response.json(), cookie: cookieFrom(response) };
}

before(async () => {
  boss = await createQueue(process.env.TEST_DATABASE_URL);
  app = await buildApp({ pool, boss, config, logger: false });
  await app.ready();
});

after(async () => {
  await app?.close();
  await boss?.stop();
  await pool.end();
});

test("gestão lista todos os cadastros, incluindo contas antigas e bloqueadas", async () => {
  const admin = await register();
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.body.user.id]);
  const older = await register();
  await pool.query("UPDATE users SET active=false,created_at='2000-01-01' WHERE id=$1", [
    older.body.user.id,
  ]);
  const prefix = randomUUID();
  await pool.query(
    `INSERT INTO users(name,email)
     SELECT 'Conta de teste', $1 || '-' || number || '@example.test'
     FROM generate_series(1, 100) AS number`,
    [prefix],
  );

  const response = await app.inject({
    url: "/api/admin/users",
    headers: { cookie: admin.cookie },
  });
  assert.equal(response.statusCode, 200, response.body);
  const { items, defaultGenerationLimit } = response.json();
  assert.equal(defaultGenerationLimit, config.AI_DAILY_USER_LIMIT);
  assert.equal(items.filter((account) => account.email.startsWith(prefix)).length, 100);
  const listed = items.find((account) => account.id === older.body.user.id);
  assert.ok(listed, "a conta antiga deve aparecer na lista");
  assert.equal(listed.active, false);
  assert.equal(listed.email_verified_at, null);
});

test("histórico administrativo registra mudanças de nome feitas no perfil", async () => {
  const admin = await register();
  const account = await register({ name: "Nome anterior" });
  const id = account.body.user.id;
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.body.user.id]);

  for (const name of ["Nome anterior", "Nome atualizado", "Nome atualizado"]) {
    const response = await app.inject({
      method: "PUT",
      url: "/api/auth/profile",
      headers: { cookie: account.cookie },
      payload: { name },
    });
    assert.equal(response.statusCode, 200, response.body);
    assert.equal(response.json().user.name, name);
  }

  const response = await app.inject({
    url: "/api/admin/users/audit",
    headers: { cookie: admin.cookie },
  });
  assert.equal(response.statusCode, 200, response.body);
  const entries = response.json().items.filter((entry) => entry.target_id === id);
  assert.deepEqual(
    entries.map(({ before_data, after_data }) => [before_data, after_data]),
    [[{ name: "Nome anterior" }, { name: "Nome atualizado" }]],
  );

  const deletion = await app.inject({
    method: "DELETE",
    url: "/api/account",
    headers: { cookie: account.cookie },
    payload: { confirmation: "EXCLUIR" },
  });
  assert.equal(deletion.statusCode, 200, deletion.body);
  const afterDeletion = await app.inject({
    url: "/api/admin/users/audit",
    headers: { cookie: admin.cookie },
  });
  assert.equal(afterDeletion.statusCode, 200, afterDeletion.body);
  assert.equal(
    afterDeletion.json().items.some((entry) => entry.target_id === id),
    false,
  );
});

test("gestão revoga sessões, restaura acesso e registra apenas mudanças reais", async () => {
  const admin = await register();
  const account = await register();
  const adminId = admin.body.user.id;
  const id = account.body.user.id;
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [adminId]);
  const action = (changes, cookie = admin.cookie) =>
    app.inject({
      method: "POST",
      url: "/api/admin/actions",
      headers: { cookie },
      payload: { id, action: "user", ...changes },
    });
  const audit = (cookie) => app.inject({ url: "/api/admin/users/audit", headers: { cookie } });
  const login = () =>
    app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: remoteIp(232),
      payload: { email: account.body.user.email, password: "senha-de-teste-segura" },
    });
  const session = (cookie) => app.inject({ url: "/api/auth/session", headers: { cookie } });

  assert.equal((await action({ active: false }, account.cookie)).statusCode, 403);
  assert.equal((await audit(account.cookie)).statusCode, 403);
  assert.equal((await action({ id: adminId.toUpperCase(), active: false })).statusCode, 409);
  assert.equal((await action({ id: randomUUID(), active: false })).statusCode, 404);
  assert.equal((await action({ generationLimit: 0 })).statusCode, 400);
  assert.equal((await action({ role: "user" })).statusCode, 400);
  assert.equal((await action({ active: false })).statusCode, 200);
  assert.equal((await action({ active: false })).statusCode, 200);
  assert.equal((await login()).statusCode, 401);
  assert.equal((await session(account.cookie)).statusCode, 401);
  assert.equal(
    (await pool.query("SELECT 1 FROM auth_sessions WHERE user_id=$1", [id])).rowCount,
    0,
  );

  assert.equal(
    (await action({ active: true, generationLimit: 12, role: "admin" })).statusCode,
    200,
  );
  assert.equal((await session(account.cookie)).statusCode, 401);
  const loggedIn = await login();
  assert.equal(loggedIn.statusCode, 200, loggedIn.body);
  assert.equal(loggedIn.json().user.role, "admin");
  const stored = await pool.query(
    "SELECT active,generation_limit,role,updated_at > created_at AS changed FROM users WHERE id=$1",
    [id],
  );
  assert.deepEqual(stored.rows[0], {
    active: true,
    generation_limit: 12,
    role: "admin",
    changed: true,
  });

  await pool.query(
    `INSERT INTO admin_audit(actor_id,action,target_id)
     SELECT $1,'source',$2 FROM generate_series(1,101)`,
    [adminId, id],
  );
  const response = await audit(admin.cookie);
  assert.equal(response.statusCode, 200, response.body);
  const entries = response.json().items.filter((entry) => entry.target_id === id);
  assert.deepEqual(
    entries.map(({ before_data, after_data }) => [before_data, after_data]),
    [
      [
        { role: "user", active: false, generation_limit: null },
        { role: "admin", active: true, generationLimit: 12 },
      ],
      [
        { role: "user", active: true, generation_limit: null },
        { role: "user", active: false, generationLimit: null },
      ],
    ],
  );
});

test("health, validação e proteção da sessão respondem corretamente", async () => {
  const health = await app.inject({ method: "GET", url: "/api/health" });
  assert.equal(health.statusCode, 200);
  assert.deepEqual(health.json(), { status: "ok", database: "ok" });

  const invalid = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: remoteIp(2),
    headers: headersFor(2),
    payload: { name: "A", email: "not-an-email", password: "short" },
  });
  assert.equal(invalid.statusCode, 400);

  const anonymous = await app.inject({ method: "GET", url: "/api/auth/session" });
  assert.equal(anonymous.statusCode, 401);
});

test("consulta e cadastro sem nome permitem salvar nome antes do onboarding", async () => {
  const email = `pending-${randomUUID()}@example.test`;
  const check = (value, ip = 220) =>
    app.inject({
      method: "POST",
      url: "/api/auth/check-email",
      remoteAddress: remoteIp(ip),
      payload: { email: value },
    });
  assert.deepEqual((await check(email)).json(), { exists: false });
  assert.equal((await check("invalid")).statusCode, 400);
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: remoteIp(nextRegistrationIp++),
    payload: { email, password: "senha-de-teste-segura" },
  });
  assert.equal(response.statusCode, 201, response.body);
  assert.equal(response.json().user.name, "");
  assert.deepEqual((await check(`  ${email.toUpperCase()}  `)).json(), { exists: true });
  const cookie = cookieFrom(response);
  const saved = await app.inject({
    method: "PUT",
    url: "/api/auth/profile",
    headers: { cookie },
    payload: { name: "  Lia  " },
  });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().user.name, "Lia");
  const profile = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    headers: { cookie },
  });
  assert.equal(profile.json().preferences.onboardingCompleted, false);
  await pool.query("UPDATE users SET active=false WHERE id=$1", [response.json().user.id]);
  assert.deepEqual((await check(email)).json(), { exists: true });
  for (let i = 0; i < 5; i++) assert.equal((await check(email, 221)).statusCode, 200);
  assert.equal((await check(email, 221)).statusCode, 429);
});

test("cadastro cria usuário, preferência, hash e sessão httpOnly no PostgreSQL", async () => {
  const email = `account-${randomUUID()}@example.test`;
  const { response, body, cookie } = await register({ email, name: "Ana Teste" });

  assert.equal(body.user.email, email);
  assert.equal(body.user.name, "Ana Teste");
  assert.match(response.headers["set-cookie"], /HttpOnly/i);
  assert.match(response.headers["set-cookie"], /SameSite=Lax/i);

  const {
    rows: [stored],
  } = await pool.query(
    `SELECT users.id, users.password_hash, user_preferences.user_id
       FROM users JOIN user_preferences ON user_preferences.user_id = users.id
      WHERE users.email = $1`,
    [email],
  );
  assert.ok(stored);
  assert.notEqual(stored.password_hash, "senha-de-teste-segura");
  assert.equal(stored.user_id, stored.id);

  const rawToken = cookie.slice("wisen_session=".length);
  const { rows: sessions } = await pool.query(
    "SELECT token_hash FROM auth_sessions WHERE user_id = $1",
    [stored.id],
  );
  assert.equal(sessions.length, 1);
  assert.notEqual(sessions[0].token_hash, rawToken);

  const currentSession = await app.inject({
    method: "GET",
    url: "/api/auth/session",
    remoteAddress: remoteIp(3),
    headers: headersFor(3, { cookie }),
  });
  assert.equal(currentSession.statusCode, 200);
  assert.equal(currentSession.json().user.id, stored.id);

  const duplicate = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: remoteIp(4),
    headers: headersFor(4),
    payload: { name: "Outra pessoa", email, password: "senha-de-teste-segura" },
  });
  assert.equal(duplicate.statusCode, 409);

  const logout = await app.inject({
    method: "POST",
    url: "/api/auth/logout",
    remoteAddress: remoteIp(5),
    headers: headersFor(5, { cookie }),
  });
  assert.equal(logout.statusCode, 204);
  const expiredSession = await app.inject({
    method: "GET",
    url: "/api/auth/session",
    remoteAddress: remoteIp(6),
    headers: headersFor(6, { cookie }),
  });
  assert.equal(expiredSession.statusCode, 401);
});

test("perfil lê e salva dados pessoais, interesses e notificações", async () => {
  const { body, cookie } = await register({ name: "Perfil Original" });
  const headers = headersFor(14, { cookie });
  const initialProfile = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    headers,
  });

  assert.equal(initialProfile.statusCode, 200, initialProfile.body);
  assert.deepEqual(initialProfile.json().preferences, {
    interests: [],
    onboardingCompleted: false,
    familiarity: null,
    notifications: { reviewReminders: true, weeklySummary: false },
  });

  const skipOnboarding = await app.inject({
    method: "PUT",
    url: "/api/auth/profile",
    headers,
    payload: {
      name: body.user.name,
      email: body.user.email,
      interests: [],
      notifications: { reviewReminders: true, weeklySummary: false },
    },
  });
  assert.equal(skipOnboarding.statusCode, 400, skipOnboarding.body);
  const skippedProfile = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    headers,
  });
  assert.equal(skippedProfile.json().preferences.onboardingCompleted, false);

  const update = await app.inject({
    method: "PUT",
    url: "/api/auth/profile",
    headers,
    payload: {
      name: "Perfil Atualizado",
      email: body.user.email,
      interests: ["Tecnologia", "Saúde", "Economia"],
      notifications: { reviewReminders: false, weeklySummary: true },
    },
  });
  assert.equal(update.statusCode, 200, update.body);
  assert.equal(update.json().user.name, "Perfil Atualizado");

  const savedProfile = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    headers,
  });
  assert.equal(savedProfile.statusCode, 200, savedProfile.body);
  assert.deepEqual(savedProfile.json(), {
    user: { ...body.user, name: "Perfil Atualizado" },
    location: null,
    avatarDataUrl: null,
    preferences: {
      interests: ["Tecnologia", "Saúde", "Economia"],
      onboardingCompleted: true,
      familiarity: null,
      notifications: { reviewReminders: false, weeklySummary: true },
    },
  });

  const avatarDataUrl = "data:image/webp;base64,aGVsbG8=";
  const avatarUpdate = await app.inject({
    method: "PUT",
    url: "/api/auth/avatar",
    headers,
    payload: { avatarDataUrl },
  });
  assert.equal(avatarUpdate.statusCode, 200, avatarUpdate.body);
  assert.equal(avatarUpdate.json().avatarDataUrl, avatarDataUrl);

  const profileWithAvatar = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    headers,
  });
  assert.equal(profileWithAvatar.json().avatarDataUrl, avatarDataUrl);
});

test("categorias disponíveis vêm da lista administrada e só admin pode alterá-la", async () => {
  const { body, cookie } = await register();
  const anonymous = await app.inject({ method: "GET", url: "/api/categories" });
  assert.equal(anonymous.statusCode, 401);

  const available = await app.inject({
    method: "GET",
    url: "/api/categories",
    headers: { cookie },
  });
  assert.equal(available.statusCode, 200, available.body);
  assert.ok(available.json().categories.some((category) => category.name === "Tecnologia"));

  const forbidden = await app.inject({
    method: "GET",
    url: "/api/admin/categories",
    headers: { cookie },
  });
  assert.equal(forbidden.statusCode, 403);

  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [body.user.id]);
  const adminCategories = await app.inject({
    method: "GET",
    url: "/api/admin/categories",
    headers: { cookie },
  });
  assert.equal(adminCategories.statusCode, 200, adminCategories.body);
  const allCategories = adminCategories.json().categories;
  const tooFewCategories = await app.inject({
    method: "PUT",
    url: "/api/admin/categories",
    headers: { cookie },
    payload: {
      categories: allCategories.map((category, index) => ({
        id: category.id,
        available: index < 2,
      })),
    },
  });
  assert.equal(tooFewCategories.statusCode, 400, tooFewCategories.body);
  const technology = allCategories.find((category) => category.name === "Tecnologia");
  assert.ok(technology);

  const disableTechnology = await app.inject({
    method: "PUT",
    url: "/api/admin/categories",
    headers: { cookie },
    payload: { categories: [{ id: technology.id, available: false }] },
  });
  assert.equal(disableTechnology.statusCode, 200, disableTechnology.body);
  assert.equal(
    disableTechnology.json().categories.find((category) => category.id === technology.id).available,
    false,
  );

  const availableAfterUpdate = await app.inject({
    method: "GET",
    url: "/api/categories",
    headers: { cookie },
  });
  assert.equal(
    availableAfterUpdate.json().categories.some((category) => category.id === technology.id),
    false,
  );

  const disableAll = await app.inject({
    method: "PUT",
    url: "/api/admin/categories",
    headers: { cookie },
    payload: { categories: allCategories.map(({ id }) => ({ id, available: false })) },
  });
  assert.equal(disableAll.statusCode, 400);

  const restoreTechnology = await app.inject({
    method: "PUT",
    url: "/api/admin/categories",
    headers: { cookie },
    payload: { categories: [{ id: technology.id, available: true }] },
  });
  assert.equal(restoreTechnology.statusCode, 200, restoreTechnology.body);
});

test("login valida credenciais e persiste a duração de lembrar-me", async () => {
  const email = `login-${randomUUID()}@example.test`;
  await register({ email });

  const invalid = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    remoteAddress: remoteIp(7),
    headers: headersFor(7),
    payload: { email, password: "senha-incorreta" },
  });
  assert.equal(invalid.statusCode, 401);
  assert.equal(invalid.json().message, "E-mail ou senha inválidos");

  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    remoteAddress: remoteIp(8),
    headers: headersFor(8),
    payload: { email, password: "senha-de-teste-segura", remember: true },
  });
  assert.equal(login.statusCode, 200);
  const cookie = cookieFrom(login);
  assert.match(login.headers["set-cookie"], /Max-Age=2592000/i);

  const { rows } = await pool.query(
    "SELECT expires_at FROM auth_sessions JOIN users ON users.id = auth_sessions.user_id WHERE users.email = $1 ORDER BY auth_sessions.created_at DESC LIMIT 1",
    [email],
  );
  assert.ok(rows[0].expires_at.getTime() > Date.now() + 29 * 24 * 60 * 60 * 1000);
  assert.equal(cookie.startsWith("wisen_session="), true);
});

test("busca é privada e cada pessoa só consulta os próprios pedidos", async () => {
  const first = await register({ email: `first-${randomUUID()}@example.test` });
  const second = await register({ email: `second-${randomUUID()}@example.test` });

  const anonymous = await app.inject({
    method: "POST",
    url: "/api/search",
    remoteAddress: remoteIp(9),
    headers: headersFor(9),
    payload: { query: "inflação e taxa de juros" },
  });
  assert.equal(anonymous.statusCode, 401);

  const created = await app.inject({
    method: "POST",
    url: "/api/search",
    remoteAddress: remoteIp(10),
    headers: headersFor(10, { cookie: first.cookie }),
    payload: { query: "inflação e taxa de juros" },
  });
  assert.equal(created.statusCode, 202, created.body);
  const searchId = created.json().id;

  const { rows } = await pool.query("SELECT user_id FROM search_requests WHERE id = $1", [
    searchId,
  ]);
  assert.equal(rows[0].user_id, first.body.user.id);

  const ownSearch = await app.inject({
    method: "GET",
    url: `/api/search/${searchId}`,
    remoteAddress: remoteIp(11),
    headers: headersFor(11, { cookie: first.cookie }),
  });
  assert.equal(ownSearch.statusCode, 200);
  assert.equal(ownSearch.json().status, "pending");

  const otherSearch = await app.inject({
    method: "GET",
    url: `/api/search/${searchId}`,
    remoteAddress: remoteIp(12),
    headers: headersFor(12, { cookie: second.cookie }),
  });
  assert.equal(otherSearch.statusCode, 404);

  const operationsSearch = await app.inject({
    method: "GET",
    url: `/api/search/${searchId}`,
    remoteAddress: remoteIp(13),
    headers: headersFor(13, { authorization: `Bearer ${operationsToken}` }),
  });
  assert.equal(operationsSearch.statusCode, 200);
});

test("login limita tentativas por endereço de origem", async () => {
  const results = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    results.push(
      await app.inject({
        method: "POST",
        url: "/api/auth/login",
        remoteAddress: remoteIp(99),
        headers: headersFor(99),
        payload: { email: "limite@example.test", password: "senha-incorreta" },
      }),
    );
  }
  assert.deepEqual(
    results.slice(0, 5).map(({ statusCode }) => statusCode),
    [401, 401, 401, 401, 401],
  );
  assert.equal(results[5].statusCode, 429);
});

test("perfil salva blocos independentes, valida entradas e não conclui onboarding por outros campos", async () => {
  const { body, cookie } = await register();
  const request = (payload) =>
    app.inject({
      method: "PUT",
      url: "/api/auth/profile",
      remoteAddress: remoteIp(110),
      headers: { cookie },
      payload,
    });
  const read = async () =>
    (
      await app.inject({
        method: "GET",
        url: "/api/auth/profile",
        remoteAddress: remoteIp(110),
        headers: { cookie },
      })
    ).json();
  assert.equal(
    (await request({ name: "Novo Nome", email: `  ${body.user.email.toUpperCase()}  ` }))
      .statusCode,
    200,
  );
  assert.equal((await read()).preferences.onboardingCompleted, false);
  assert.equal(
    (await request({ notifications: { reviewReminders: false, weeklySummary: true } })).statusCode,
    200,
  );
  assert.equal((await read()).preferences.onboardingCompleted, false);
  assert.equal((await request({ interests: ["Tecnologia"] })).statusCode, 400);
  assert.equal((await request({ interests: ["Tecnologia", "Economia"] })).statusCode, 400);
  assert.equal((await request({ onboardingCompleted: true })).statusCode, 400);
  assert.equal(
    (await request({ interests: ["Tecnologia", "Economia", "Tema inexistente"] })).statusCode,
    400,
  );
  assert.equal(
    (await request({ interests: ["Tecnologia", "Tecnologia", "Economia"] })).statusCode,
    400,
  );
  assert.equal(
    (await request({ interests: ["Tecnologia", "Economia", "Ciência"] })).statusCode,
    200,
  );
  const profile = await read();
  assert.equal(profile.user.name, "Novo Nome");
  assert.equal(profile.user.email, body.user.email);
  assert.deepEqual(profile.preferences, {
    interests: ["Tecnologia", "Economia", "Ciência"],
    onboardingCompleted: true,
    familiarity: null,
    notifications: { reviewReminders: false, weeklySummary: true },
  });
  for (const payload of [
    {},
    { email: body.user.email },
    { interests: null },
    { interests: [""] },
    { interests: ["Tecnologia"] },
    { interests: ["Tecnologia", "Tecnologia", "Economia"] },
    { interests: Array(51).fill("Tema") },
    { notifications: { weeklySummary: true } },
    { role: "admin" },
  ]) {
    assert.equal((await request(payload)).statusCode, 400, JSON.stringify(payload));
  }
  const [first, second] = await Promise.all([
    request({ interests: ["Ciência", "Economia", "Saúde"] }),
    request({ notifications: { reviewReminders: true, weeklySummary: false } }),
  ]);
  assert.equal(first.statusCode, 200);
  assert.equal(second.statusCode, 200);
  assert.deepEqual((await read()).preferences, {
    interests: ["Ciência", "Economia", "Saúde"],
    onboardingCompleted: true,
    familiarity: null,
    notifications: { reviewReminders: true, weeklySummary: false },
  });
});

test("avatar aceita imagem acima de 16 KiB e mantém limites por rota", async () => {
  const { cookie } = await register();
  const request = (payload, url = "/api/auth/avatar") =>
    app.inject({ method: "PUT", url, remoteAddress: remoteIp(111), headers: { cookie }, payload });
  const avatarDataUrl = `data:image/webp;base64,${Buffer.alloc(40000).toString("base64")}`;
  const response = await request({ avatarDataUrl });
  assert.equal(response.statusCode, 200, response.body);
  assert.equal(response.json().avatarDataUrl, avatarDataUrl);
  const profile = await app.inject({
    method: "GET",
    url: "/api/auth/profile",
    remoteAddress: remoteIp(111),
    headers: { cookie },
  });
  assert.equal(profile.json().avatarDataUrl, avatarDataUrl);
  assert.equal(
    (await request({ avatarDataUrl: `data:image/png;base64,${"a".repeat(800000)}` })).statusCode,
    400,
  );
  assert.equal((await request({ avatarDataUrl: "a".repeat(1100000) })).statusCode, 413);
  assert.equal(
    (await request({ interests: ["a".repeat(20000)] }, "/api/auth/profile")).statusCode,
    413,
  );
  assert.equal(
    (await request({ avatarDataUrl: "data:text/html;base64,aGVsbG8=" })).statusCode,
    400,
  );
  assert.equal((await request({ avatarDataUrl: null })).statusCode, 200);
});

test("disputa concorrente pelo mesmo e-mail retorna sucesso e conflito", async () => {
  const accounts = await Promise.all([register(), register()]);
  const email = `race-${randomUUID()}@example.test`;
  const results = await Promise.all(
    accounts.map(({ cookie }, index) =>
      app.inject({
        method: "PUT",
        url: "/api/auth/profile",
        remoteAddress: remoteIp(112 + index),
        headers: { cookie },
        payload: { name: "Mesmo destino", email },
      }),
    ),
  );
  assert.deepEqual(results.map((response) => response.statusCode).sort(), [200, 409]);
  const { rows } = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
  assert.equal(rows.length, 1);
});

test("onboarding exige três interesses e permite omitir só a familiaridade", async () => {
  for (const familiarity of [undefined, "basic"]) {
    const { cookie } = await register();
    const headers = headersFor(117, { cookie });
    const result = await app.inject({
      method: "PUT",
      url: "/api/auth/profile",
      headers,
      payload: {
        interests: ["Tecnologia", "Saúde", "Economia"],
        onboardingCompleted: true,
        location: { countryCode: "BR", stateId: 2021 },
        ...(familiarity ? { familiarity } : {}),
      },
    });
    assert.equal(result.statusCode, 200, result.body);
    const profile = await app.inject({ method: "GET", url: "/api/auth/profile", headers });
    assert.equal(profile.json().preferences.onboardingCompleted, true);
    assert.equal(profile.json().preferences.familiarity, familiarity ?? null);
    assert.deepEqual(profile.json().preferences.interests, ["Tecnologia", "Saúde", "Economia"]);
  }
});
