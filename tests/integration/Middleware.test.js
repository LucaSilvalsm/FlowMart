import { test, describe, before, afterEach, after } from "node:test";

import assert from "node:assert/strict";

import { randomBytes, randomUUID } from "node:crypto";

import express from "express";

// ==========================================================
// SEGURANÇA DO AMBIENTE DE TESTES
// ==========================================================

// Impede a execução dos testes no banco de desenvolvimento.
if (
  process.env.NODE_ENV !== "test" ||
  process.env.DB_NAME !== "flowmark_test"
) {
  throw new Error("Os testes de integração exigem o banco flowmark_test.");
}

// Configura credenciais JWT exclusivas para os testes.
process.env.JWT_SECRET = randomBytes(32).toString("base64url");
process.env.JWT_ISSUER = "flowmark-test";
process.env.JWT_AUDIENCE = "flowmark-api-test";

// ==========================================================
// IMPORTAÇÕES DA APLICAÇÃO
// ==========================================================

const { default: sequelize } = await import("../../config/database.js");

const { default: User } = await import("../../src/Users/UserModel.js");

const { default: UserService } = await import("../../src/Users/UserService.js");

const { default: UserRepository } =
  await import("../../src/Users/UserRepository.js");

const { default: AuthService } = await import("../../src/Auth/AuthService.js");

const { default: authMiddleware } =
  await import("../../middleware/AuthMiddleware.js");

const { default: roleMiddleware } =
  await import("../../middleware/RoleMiddleware.js");

const { default: errorHandler } =
  await import("../../middleware/ErrorHandler.js");

// ==========================================================
// CONFIGURAÇÕES INICIAIS
// ==========================================================

const userService = new UserService();
const userRepository = new UserRepository();
const authService = new AuthService();

const createdUserIds = [];

let server;
let baseUrl;
let safeDatabase = false;

// ==========================================================
// APLICAÇÃO EXPRESS EXCLUSIVA PARA TESTES
// ==========================================================

const app = express();

app.use(express.json());

// Rota que exige somente autenticação.
app.get("/protected", authMiddleware, (req, res) => {
  return res.status(200).json({
    user: req.user,
  });
});

// Rota exclusiva para freelancers.
app.get(
  "/freelancers",
  authMiddleware,
  roleMiddleware("FREELANCER"),
  (req, res) => {
    return res.status(200).json({
      user: req.user,
    });
  },
);

// Rota compartilhada entre freelancers e contratantes.
app.get(
  "/marketplace",
  authMiddleware,
  roleMiddleware("FREELANCER", "CONTRATANTE"),
  (req, res) => {
    return res.status(200).json({
      user: req.user,
    });
  },
);

// Rota exclusiva para administradores.
app.get("/admin", authMiddleware, roleMiddleware("ADMIN"), (req, res) => {
  return res.status(200).json({
    user: req.user,
  });
});

// Registra o middleware global de erros por último.
app.use(errorHandler);

// ==========================================================
// HOOKS DE TESTE
// ==========================================================

// Executado antes de iniciar os testes.
before(async () => {
  await sequelize.authenticate();

  // Confirma o banco realmente conectado.
  const [rows] = await sequelize.query("SELECT current_database() AS name");

  assert.equal(rows[0].name, "flowmark_test");

  safeDatabase = true;

  // Inicia um servidor HTTP em uma porta disponível.
  await new Promise((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", resolve);

    server.once("error", reject);
  });

  // Recupera a porta escolhida pelo sistema operacional.
  const { port } = server.address();

  baseUrl = `http://127.0.0.1:${port}`;
});

// Executado após cada cenário de teste.
afterEach(async () => {
  // Remove somente os usuários criados pelos testes.
  if (safeDatabase && createdUserIds.length > 0) {
    await User.destroy({
      where: {
        id: createdUserIds,
      },
    });

    createdUserIds.length = 0;
  }
});

// Encerra o servidor HTTP e as conexões com o banco.
after(async () => {
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            return reject(error);
          }

          resolve();
        });
      });
    }
  } finally {
    await sequelize.close();
  }
});

// ==========================================================
// FUNÇÕES AUXILIARES
// ==========================================================

// Cria um usuário ativo e autenticado para os testes.
async function createAuthenticatedUser(role = "FREELANCER") {
  const credentials = {
    name: "Usuário Teste",
    email: `${randomUUID()}@flowmark.test`,
    password: "SenhaDeTeste@2026",
    role,
  };

  const user = await userService.register(credentials);

  // Registra o usuário para limpeza posterior.
  createdUserIds.push(user.id);

  // Simula a confirmação do e-mail no banco de testes.
  await sequelize.transaction(async (transaction) => {
    await userRepository.verifyUserEmail(user.id, { transaction });

    await userRepository.updateUserStatus(user.id, "ACTIVE", { transaction });
  });

  // Realiza a autenticação.
  const session = await authService.login(credentials);

  return {
    user,
    credentials,
    session,
  };
}

// Realiza uma requisição HTTP autenticada.
async function requestWithToken(path, accessToken) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "GET",

    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const body = await response.json();

  return {
    status: response.status,
    headers: response.headers,
    body,
  };
}

// ==========================================================
// TESTES DO AUTH MIDDLEWARE
// ==========================================================

describe("AuthMiddleware", () => {
  test("MID-001 - Deve impedir acesso sem Access Token", async () => {
    const response = await fetch(`${baseUrl}/protected`);

    const body = await response.json();

    assert.equal(response.status, 401);

    assert.equal(body.code, "AUTHENTICATION_REQUIRED");

    assert.equal(response.headers.get("www-authenticate"), "Bearer");
  });

  test("MID-002 - Deve rejeitar cabeçalho Authorization inválido", async () => {
    const response = await fetch(`${baseUrl}/protected`, {
      headers: {
        Authorization: "Basic token-invalido",
      },
    });

    const body = await response.json();

    assert.equal(response.status, 401);

    assert.equal(body.code, "INVALID_AUTHORIZATION_HEADER");
  });

  test("MID-003 - Deve rejeitar um Access Token inválido", async () => {
    const result = await requestWithToken("/protected", "aaa.bbb.ccc");

    assert.equal(result.status, 401);

    assert.equal(result.body.code, "INVALID_ACCESS_TOKEN");
  });

  test("MID-004 - Deve permitir acesso com Access Token válido", async () => {
    const { user, session } = await createAuthenticatedUser();

    const result = await requestWithToken("/protected", session.accessToken);

    assert.equal(result.status, 200);

    assert.equal(result.body.user.id, user.id);

    assert.equal(result.body.user.role, "FREELANCER");

    assert.ok(result.body.user.sessionId);

    // Garante que o hash da senha não seja retornado.
    assert.equal(Object.hasOwn(result.body.user, "passwordHash"), false);
  });

  test("MID-005 - Deve impedir acesso após revogação da sessão", async () => {
    const { session } = await createAuthenticatedUser();

    // Encerra a sessão.
    await authService.logout(session.refreshToken);

    const result = await requestWithToken("/protected", session.accessToken);

    assert.equal(result.status, 401);

    assert.equal(result.body.code, "INVALID_SESSION");
  });

  test("MID-006 - Deve impedir acesso de usuário bloqueado", async () => {
    const { user, session } = await createAuthenticatedUser();

    // Bloqueia o usuário após o login.
    await userRepository.updateUserStatus(user.id, "BLOCKED");

    const result = await requestWithToken("/protected", session.accessToken);

    assert.equal(result.status, 403);

    assert.equal(result.body.code, "ACCOUNT_BLOCKED");
  });
});

// ==========================================================
// TESTES DO ROLE MIDDLEWARE
// ==========================================================

describe("RoleMiddleware", () => {
  test("MID-007 - Deve permitir acesso de freelancer", async () => {
    const { session } = await createAuthenticatedUser("FREELANCER");

    const result = await requestWithToken("/freelancers", session.accessToken);

    assert.equal(result.status, 200);

    assert.equal(result.body.user.role, "FREELANCER");
  });

  test("MID-008 - Deve impedir acesso de contratante em rota de freelancer", async () => {
    const { session } = await createAuthenticatedUser("CONTRATANTE");

    const result = await requestWithToken("/freelancers", session.accessToken);

    assert.equal(result.status, 403);

    assert.equal(result.body.code, "FORBIDDEN_ROLE");
  });

  test("MID-009 - Deve permitir freelancer em rota compartilhada", async () => {
    const { session } = await createAuthenticatedUser("FREELANCER");

    const result = await requestWithToken("/marketplace", session.accessToken);

    assert.equal(result.status, 200);
  });

  test("MID-010 - Deve permitir contratante em rota compartilhada", async () => {
    const { session } = await createAuthenticatedUser("CONTRATANTE");

    const result = await requestWithToken("/marketplace", session.accessToken);

    assert.equal(result.status, 200);
  });

  test("MID-011 - Deve impedir usuário comum de acessar rota administrativa", async () => {
    const { session } = await createAuthenticatedUser("FREELANCER");

    const result = await requestWithToken("/admin", session.accessToken);

    assert.equal(result.status, 403);

    assert.equal(result.body.code, "FORBIDDEN_ROLE");
  });
});
