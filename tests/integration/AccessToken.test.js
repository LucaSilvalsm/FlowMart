import { test, describe, before, afterEach, after } from "node:test";

import assert from "node:assert/strict";

import { randomBytes, randomUUID } from "node:crypto";

import { SignJWT } from "jose";

// ==========================================================
// SEGURANÇA DO AMBIENTE DE TESTES
// ==========================================================

// Impede a execução no banco de desenvolvimento.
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

const { generateAccessToken, verifyAccessToken } =
  await import("../../utils/TokenUtils.js");

// ==========================================================
// CONFIGURAÇÕES INICIAIS
// ==========================================================

const userService = new UserService();
const userRepository = new UserRepository();
const authService = new AuthService();

// Armazena os usuários criados durante os testes.
const createdUserIds = [];

let safeDatabase = false;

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

// Encerra as conexões após finalizar os testes.
after(async () => {
  await sequelize.close();
});

// ==========================================================
// FUNÇÕES AUXILIARES
// ==========================================================

// Cria um usuário fictício e confirma seu endereço de e-mail.
async function createActiveUser(role = "FREELANCER") {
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

  return {
    user,
    credentials,
  };
}

// Cria um usuário ativo e realiza sua autenticação.
async function createAuthenticatedUser(role = "FREELANCER") {
  const { user, credentials } = await createActiveUser(role);

  const session = await authService.login(credentials);

  return {
    user,
    credentials,
    session,
  };
}

// Gera um Access Token expirado para os testes.
async function createExpiredAccessToken(userId, familyId) {
  const secret = Buffer.from(process.env.JWT_SECRET, "base64url");

  const now = Math.floor(Date.now() / 1000);

  return (
    new SignJWT({
      sid: familyId,
    })
      .setProtectedHeader({
        alg: "HS256",
        typ: "at+jwt",
      })
      .setSubject(userId)
      .setJti(randomUUID())
      .setIssuer(process.env.JWT_ISSUER)
      .setAudience(process.env.JWT_AUDIENCE)

      // Simula um token emitido e expirado no passado.
      .setIssuedAt(now - 120)
      .setExpirationTime(now - 60)

      .sign(secret)
  );
}

// ==========================================================
// TESTES DE VALIDAÇÃO DO ACCESS TOKEN
// ==========================================================

describe("Validação do Access Token", () => {
  test("AUTH-009 - Deve autenticar um Access Token válido", async () => {
    // Arrange
    const { user, session } = await createAuthenticatedUser();

    // Act
    const authenticatedUser = await authService.authenticateAccessToken(
      session.accessToken,
    );

    // Assert
    assert.equal(authenticatedUser.id, user.id);
    assert.equal(authenticatedUser.role, "FREELANCER");
    assert.equal(authenticatedUser.status, "ACTIVE");
    assert.equal(authenticatedUser.email, user.email);

    const payload = await verifyAccessToken(session.accessToken);

    assert.equal(authenticatedUser.sessionId, payload.sid);

    // Garante que informações sensíveis não sejam retornadas.
    assert.equal(Object.hasOwn(authenticatedUser, "passwordHash"), false);
  });

  test("AUTH-010 - Deve rejeitar um Access Token adulterado", async () => {
    const { session } = await createAuthenticatedUser();

    // Separa as três partes do JWT.
    const [header, payload, signature] = session.accessToken.split(".");

    // Altera o primeiro caractere da assinatura.
    const firstCharacter = signature[0] === "A" ? "B" : "A";

    const invalidSignature = firstCharacter + signature.slice(1);

    // Reconstrói o token com uma assinatura inválida.
    const invalidToken = `${header}.${payload}.${invalidSignature}`;

    await assert.rejects(
      () => authService.authenticateAccessToken(invalidToken),
      {
        statusCode: 401,
        code: "INVALID_ACCESS_TOKEN",
      },
    );
  });

  test("AUTH-011 - Deve rejeitar um Access Token expirado", async () => {
    const { user, session } = await createAuthenticatedUser();

    const payload = await verifyAccessToken(session.accessToken);

    // Gera um token corretamente assinado, porém expirado.
    const expiredToken = await createExpiredAccessToken(user.id, payload.sid);

    await assert.rejects(
      () => authService.authenticateAccessToken(expiredToken),
      {
        statusCode: 401,
        code: "INVALID_ACCESS_TOKEN",
      },
    );
  });

  test("AUTH-012 - Deve rejeitar um token com sessão inexistente", async () => {
    const { user } = await createActiveUser();

    // Gera um JWT válido associado a uma sessão inexistente.
    const accessToken = await generateAccessToken({
      userId: user.id,
      familyId: randomUUID(),
    });

    await assert.rejects(
      () => authService.authenticateAccessToken(accessToken),
      {
        statusCode: 401,
        code: "INVALID_SESSION",
      },
    );
  });
});

// ==========================================================
// TESTES DE REVOGAÇÃO E RENOVAÇÃO DE SESSÕES
// ==========================================================

describe("Autorização de sessões", () => {
  test("AUTH-013 - Deve rejeitar o Access Token após logout", async () => {
    const { session } = await createAuthenticatedUser();

    // Encerra a sessão atual.
    await authService.logout(session.refreshToken);

    // Confirma que o Access Token não autoriza mais requisições.
    await assert.rejects(
      () => authService.authenticateAccessToken(session.accessToken),
      {
        statusCode: 401,
        code: "INVALID_SESSION",
      },
    );
  });

  test("AUTH-014 - Deve manter a autenticação após renovação normal", async () => {
    const { user, session } = await createAuthenticatedUser();

    // Renova os tokens da sessão.
    const renewal = await authService.refresh(session.refreshToken);

    const previousUser = await authService.authenticateAccessToken(
      session.accessToken,
    );

    const currentUser = await authService.authenticateAccessToken(
      renewal.accessToken,
    );

    // Os dois Access Tokens pertencem ao mesmo usuário.
    assert.equal(previousUser.id, user.id);
    assert.equal(currentUser.id, user.id);

    // A renovação mantém a mesma família de tokens.
    assert.equal(previousUser.sessionId, currentUser.sessionId);
  });

  test("AUTH-015 - Deve rejeitar os Access Tokens após reutilização do Refresh Token", async () => {
    const { session } = await createAuthenticatedUser();

    // Realiza uma renovação válida.
    const renewal = await authService.refresh(session.refreshToken);

    // Tenta reutilizar o Refresh Token anterior.
    await assert.rejects(() => authService.refresh(session.refreshToken), {
      statusCode: 401,
      code: "INVALID_SESSION",
    });

    // Confirma que os dois Access Tokens foram invalidados.
    for (const accessToken of [session.accessToken, renewal.accessToken]) {
      await assert.rejects(
        () => authService.authenticateAccessToken(accessToken),
        {
          statusCode: 401,
          code: "INVALID_SESSION",
        },
      );
    }
  });

  test("AUTH-016 - Deve impedir autenticação após bloqueio da conta", async () => {
    const { user, session } = await createAuthenticatedUser();

    // Simula o bloqueio da conta após o login.
    await userRepository.updateUserStatus(user.id, "BLOCKED");

    await assert.rejects(
      () => authService.authenticateAccessToken(session.accessToken),
      {
        statusCode: 403,
        code: "ACCOUNT_BLOCKED",
      },
    );
  });

  test("AUTH-017 - Deve rejeitar todos os Access Tokens após logout global", async () => {
    const { user, credentials } = await createActiveUser();

    // Cria duas sessões independentes.
    const sessionA = await authService.login(credentials);
    const sessionB = await authService.login(credentials);

    // Encerra todas as sessões.
    await authService.logoutAll(user.id);

    // Confirma que nenhuma das sessões continua autorizada.
    for (const session of [sessionA, sessionB]) {
      await assert.rejects(
        () => authService.authenticateAccessToken(session.accessToken),
        {
          statusCode: 401,
          code: "INVALID_SESSION",
        },
      );
    }
  });
});

// ==========================================================
// TESTES DE AUTORIZAÇÃO DO USUÁRIO
// ==========================================================

describe("Validação da situação atual da conta", () => {
  test("AUTH-018 - Deve recuperar a role atual do usuário", async () => {
    const { user, session } = await createAuthenticatedUser("FREELANCER");

    // Altera a role diretamente no banco de testes.
    // Essa alteração existe exclusivamente para simular o cenário.
    await User.update(
      {
        role: "CONTRATANTE",
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    const authenticatedUser = await authService.authenticateAccessToken(
      session.accessToken,
    );

    // Confirma que a role é consultada no banco de dados.
    assert.equal(authenticatedUser.role, "CONTRATANTE");
  });

  test("AUTH-019 - Deve impedir login de conta ativa sem e-mail confirmado", async () => {
    const { user, credentials } = await createActiveUser();

    // Simula uma conta ativa sem confirmação de e-mail.
    await User.update(
      {
        emailVerifiedAt: null,
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    await assert.rejects(() => authService.login(credentials), {
      statusCode: 403,
      code: "EMAIL_NOT_VERIFIED",
    });
  });

  test("AUTH-020 - Deve impedir renovação de sessão sem e-mail confirmado", async () => {
    const { user, session } = await createAuthenticatedUser();

    // Remove a confirmação do e-mail após o login.
    await User.update(
      {
        emailVerifiedAt: null,
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    await assert.rejects(() => authService.refresh(session.refreshToken), {
      statusCode: 401,
      code: "INVALID_SESSION",
    });
  });

  test("AUTH-021 - Deve rejeitar Access Token de conta sem e-mail confirmado", async () => {
    const { user, session } = await createAuthenticatedUser();

    // Simula a perda da confirmação do e-mail.
    await User.update(
      {
        emailVerifiedAt: null,
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    await assert.rejects(
      () => authService.authenticateAccessToken(session.accessToken),
      {
        statusCode: 403,
        code: "EMAIL_NOT_VERIFIED",
      },
    );
  });
});
