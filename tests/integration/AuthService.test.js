import { test, describe, before, afterEach, after } from "node:test";

import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";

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

// Configura credenciais JWT exclusivas para esta execução.
process.env.JWT_SECRET = randomBytes(32).toString("base64url");
process.env.JWT_ISSUER = "flowmark-test";
process.env.JWT_AUDIENCE = "flowmark-api-test";

// ==========================================================
// IMPORTAÇÕES DA APLICAÇÃO
// ==========================================================

// Importa os módulos após configurar o ambiente de testes.
const { default: sequelize } = await import("../../config/database.js");

const { default: User } = await import("../../src/Users/UserModel.js");

const { default: UserService } = await import("../../src/Users/UserService.js");

const { default: UserRepository } =
  await import("../../src/Users/UserRepository.js");

const { default: ProfileRepository } =
  await import("../../src/Profiles/ProfileRepository.js");

const { default: FreelancerProfileRepository } =
  await import("../../src/Freelancers/FreelancerProfileRepository.js");

const { default: AuthService } = await import("../../src/Auth/AuthService.js");

const { default: RefreshTokenRepository } =
  await import("../../src/Auth/RefreshTokenRepository.js");

const { verifyAccessToken, hashRefreshToken } =
  await import("../../utils/TokenUtils.js");

// ==========================================================
// CONFIGURAÇÕES INICIAIS
// ==========================================================

const userService = new UserService();
const authService = new AuthService();

const userRepository = new UserRepository();
const profileRepository = new ProfileRepository();

const freelancerProfileRepository = new FreelancerProfileRepository();

const refreshTokenRepository = new RefreshTokenRepository();

// Armazena os IDs dos usuários criados durante cada teste.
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
  // Remove somente os usuários criados pelo teste.
  if (safeDatabase && createdUserIds.length > 0) {
    await User.destroy({
      where: {
        id: createdUserIds,
      },
    });

    createdUserIds.length = 0;
  }
});

// Executado após finalizar todos os testes.
after(async () => {
  // Encerra as conexões do Sequelize.
  await sequelize.close();
});

// ==========================================================
// FUNÇÕES AUXILIARES DE TESTE
// ==========================================================

// Cria dados fictícios e exclusivos para cada cenário.
function createUserData(role = "FREELANCER") {
  return {
    name: "Usuário Teste",
    email: `${randomUUID()}@flowmark.test`,
    password: "SenhaDeTeste@2026",
    role,
  };
}

// Cadastra um usuário com o status necessário para o teste.
async function createTestUser(role = "FREELANCER", status = "PENDING") {
  const credentials = createUserData(role);

  const user = await userService.register(credentials);

  // Registra o usuário para limpeza posterior.
  createdUserIds.push(user.id);

  // Simula a confirmação de e-mail somente no banco de testes.
  if (status !== "PENDING") {
    await sequelize.transaction(async (transaction) => {
      await userRepository.verifyUserEmail(user.id, { transaction });

      await userRepository.updateUserStatus(user.id, status, { transaction });
    });
  }

  return {
    user,
    credentials,
  };
}

// ==========================================================
// TESTES DE CADASTRO
// ==========================================================

describe("Cadastro de usuários", () => {
  test("USR-001 - Deve cadastrar um freelancer", async () => {
    // Arrange e Act
    const { user } = await createTestUser("FREELANCER");

    // Assert
    assert.ok(user.id);
    assert.equal(user.role, "FREELANCER");
    assert.equal(user.status, "PENDING");

    assert.ok(user.profile);
    assert.ok(user.freelancerProfile);

    assert.equal(Object.hasOwn(user, "passwordHash"), false);

    // Confirma os relacionamentos no banco.
    const profile = await profileRepository.findProfileByUserId(user.id);

    const freelancerProfile =
      await freelancerProfileRepository.findProfileByUserId(user.id);

    assert.equal(profile.userId, user.id);
    assert.equal(freelancerProfile.userId, user.id);
  });

  test("USR-002 - Deve cadastrar um contratante", async () => {
    const { user } = await createTestUser("CONTRATANTE");

    assert.equal(user.role, "CONTRATANTE");
    assert.ok(user.profile);

    assert.equal(user.freelancerProfile, null);

    const freelancerProfile =
      await freelancerProfileRepository.findProfileByUserId(user.id);

    assert.equal(freelancerProfile, null);
  });

  test("USR-003 - Deve impedir cadastro de ADMIN", async () => {
    const userData = createUserData("ADMIN");

    await assert.rejects(() => userService.register(userData), {
      statusCode: 400,
      code: "INVALID_ROLE",
    });
  });

  test("USR-004 - Deve impedir e-mail duplicado", async () => {
    const { credentials } = await createTestUser();

    await assert.rejects(() => userService.register(credentials), {
      statusCode: 409,
      code: "EMAIL_ALREADY_EXISTS",
    });
  });

  test("USR-005 - Deve rejeitar senha curta", async () => {
    const userData = createUserData();

    userData.password = "123";

    await assert.rejects(() => userService.register(userData), {
      statusCode: 400,
      code: "INVALID_PASSWORD",
    });
  });

  test("USR-006 - Deve reverter cadastro se a criação do perfil falhar", async () => {
    const service = new UserService();
    const userData = createUserData();

    // Simula uma falha durante a criação do perfil.
    service.profileRepository.createProfile = async () => {
      throw new Error("Falha simulada no perfil.");
    };

    await assert.rejects(() => service.register(userData), {
      message: "Falha simulada no perfil.",
    });

    // Confirma que o usuário não permaneceu no banco.
    const user = await userRepository.findUserByEmail(userData.email);

    assert.equal(user, null);
  });
});

// ==========================================================
// TESTES DE LOGIN
// ==========================================================

describe("Autenticação de usuários", () => {
  test("AUTH-001 - Deve autenticar um usuário ativo", async () => {
    const { user, credentials } = await createTestUser("FREELANCER", "ACTIVE");

    const result = await authService.login(credentials);

    assert.ok(result.accessToken);
    assert.ok(result.refreshToken);

    assert.equal(result.user.id, user.id);
    assert.equal(result.user.status, "ACTIVE");

    const payload = await verifyAccessToken(result.accessToken);

    assert.equal(payload.sub, user.id);

    // Verifica a persistência do Refresh Token.
    const storedToken = await refreshTokenRepository.findTokenByHash(
      hashRefreshToken(result.refreshToken),
    );

    assert.ok(storedToken);
    assert.equal(storedToken.userId, user.id);
    assert.equal(storedToken.familyId, payload.sid);
    assert.equal(storedToken.revokedAt, null);
  });

  test("AUTH-002 - Deve rejeitar uma senha incorreta", async () => {
    const { credentials } = await createTestUser("FREELANCER", "ACTIVE");

    await assert.rejects(
      () =>
        authService.login({
          email: credentials.email,
          password: "SenhaIncorreta",
        }),
      {
        statusCode: 401,
        code: "INVALID_CREDENTIALS",
      },
    );
  });

  test("AUTH-003 - Deve impedir login de conta pendente", async () => {
    const { credentials } = await createTestUser("FREELANCER", "PENDING");

    await assert.rejects(() => authService.login(credentials), {
      statusCode: 403,
      code: "EMAIL_NOT_VERIFIED",
    });
  });

  test("AUTH-004 - Deve impedir login de conta bloqueada", async () => {
    const { credentials } = await createTestUser("FREELANCER", "BLOCKED");

    await assert.rejects(() => authService.login(credentials), {
      statusCode: 403,
      code: "ACCOUNT_BLOCKED",
    });
  });
});

// ==========================================================
// TESTES DE SESSÃO E REFRESH TOKEN
// ==========================================================

describe("Gerenciamento de sessões", () => {
  test("AUTH-005 - Deve renovar os tokens de autenticação", async () => {
    const { credentials } = await createTestUser("FREELANCER", "ACTIVE");

    const login = await authService.login(credentials);

    const renewal = await authService.refresh(login.refreshToken);

    assert.ok(renewal.accessToken);
    assert.ok(renewal.refreshToken);

    assert.notEqual(login.refreshToken, renewal.refreshToken);

    // Confirma que o token anterior foi revogado.
    const oldToken = await refreshTokenRepository.findTokenByHash(
      hashRefreshToken(login.refreshToken),
    );

    assert.ok(oldToken.revokedAt);

    // Confirma que o novo token mantém a família e a validade.
    const newToken = await refreshTokenRepository.findTokenByHash(
      hashRefreshToken(renewal.refreshToken),
    );

    assert.ok(newToken);
    assert.equal(newToken.revokedAt, null);
    assert.equal(newToken.familyId, oldToken.familyId);

    assert.equal(newToken.expiresAt.getTime(), oldToken.expiresAt.getTime());
  });

  test("AUTH-006 - Deve revogar a família ao reutilizar um token", async () => {
    const { credentials } = await createTestUser("FREELANCER", "ACTIVE");

    const login = await authService.login(credentials);

    const renewal = await authService.refresh(login.refreshToken);

    // Tenta reutilizar o token anterior.
    await assert.rejects(() => authService.refresh(login.refreshToken), {
      statusCode: 401,
      code: "INVALID_SESSION",
    });

    // Confirma que o token mais recente também foi revogado.
    const storedToken = await refreshTokenRepository.findTokenByHash(
      hashRefreshToken(renewal.refreshToken),
    );

    assert.ok(storedToken.revokedAt);
  });

  test("AUTH-007 - Deve encerrar a sessão atual", async () => {
    const { credentials } = await createTestUser("FREELANCER", "ACTIVE");

    const login = await authService.login(credentials);

    const result = await authService.logout(login.refreshToken);

    assert.equal(result.success, true);

    await assert.rejects(() => authService.refresh(login.refreshToken), {
      statusCode: 401,
      code: "INVALID_SESSION",
    });
  });

  test("AUTH-008 - Deve encerrar todas as sessões", async () => {
    const { user, credentials } = await createTestUser("FREELANCER", "ACTIVE");

    const sessionA = await authService.login(credentials);
    const sessionB = await authService.login(credentials);

    const result = await authService.logoutAll(user.id);

    assert.equal(result.success, true);
    assert.equal(result.revokedTokens, 2);

    for (const session of [sessionA, sessionB]) {
      const storedToken = await refreshTokenRepository.findTokenByHash(
        hashRefreshToken(session.refreshToken),
      );

      assert.ok(storedToken.revokedAt);
    }
  });
});
