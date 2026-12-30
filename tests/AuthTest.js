import sequelize from "../config/database.js";

import UserService from "../src/Users/UserService.js";
import UserRepository from "../src/Users/UserRepository.js";
import AuthService from "../src/Auth/AuthService.js";
import RefreshTokenRepository from "../src/Auth/RefreshTokenRepository.js";

import { verifyAccessToken, hashRefreshToken } from "../utils/TokenUtils.js";

const userService = new UserService();
const userRepository = new UserRepository();
const authService = new AuthService();
const refreshTokenRepository = new RefreshTokenRepository();

async function testAuthentication() {
  try {
    // Impede a execução deste teste fora do ambiente DEV.
    if (process.env.NODE_ENV !== "development") {
      throw new Error(
        "Este teste somente pode ser executado em desenvolvimento.",
      );
    }

    // Dados fictícios para testar o cadastro.
    const userData = {
      name: "Lucas Teste",
      email: `teste-${Date.now()}@flowmark.test`,
      password: "SenhaDeTeste@2026",
      role: "FREELANCER",
    };

    // ==================================================
    // TESTE 01 — CADASTRO
    // ==================================================

    console.log("\n===== TESTE DE CADASTRO =====");

    const registeredUser = await userService.register(userData);

    console.log("Usuário cadastrado com sucesso!");
    console.log(registeredUser);

    // ==================================================
    // TESTE 02 — ATIVAÇÃO DA CONTA EM DESENVOLVIMENTO
    // ==================================================

    console.log("\n===== ATIVAÇÃO DA CONTA =====");

    // Simula a confirmação do e-mail exclusivamente em DEV.
    // Posteriormente, essa operação será realizada pelo
    // serviço oficial de confirmação de e-mail.
    await sequelize.transaction(async (transaction) => {
      await userRepository.verifyUserEmail(registeredUser.id, { transaction });

      await userRepository.updateUserStatus(registeredUser.id, "ACTIVE", {
        transaction,
      });
    });

    console.log("Conta de teste ativada com sucesso!");

    // ==================================================
    // TESTE 03 — LOGIN
    // ==================================================

    console.log("\n===== TESTE DE LOGIN =====");

    const authentication = await authService.login({
      email: userData.email,
      password: userData.password,
    });

    console.log("Login realizado com sucesso!");

    // Exibe somente informações seguras.
    console.log(authentication.user);

    console.log("Access Token gerado:", Boolean(authentication.accessToken));

    console.log("Refresh Token gerado:", Boolean(authentication.refreshToken));

    // ==================================================
    // TESTE 04 — VALIDAÇÃO DO JWT
    // ==================================================

    console.log("\n===== VALIDAÇÃO DO JWT =====");

    const payload = await verifyAccessToken(authentication.accessToken);

    if (payload.sub !== registeredUser.id) {
      throw new Error("Identidade do JWT inválida.");
    }

    console.log("Access Token válido!");
    console.log("ID do usuário:", payload.sub);
    console.log("ID da sessão:", payload.sid);

    // ==================================================
    // TESTE 05 — PERSISTÊNCIA DO REFRESH TOKEN
    // ==================================================

    console.log("\n===== TESTE DA SESSÃO =====");

    const tokenHash = hashRefreshToken(authentication.refreshToken);

    const storedToken = await refreshTokenRepository.findTokenByHash(tokenHash);

    if (
      !storedToken ||
      storedToken.userId !== registeredUser.id ||
      storedToken.familyId !== payload.sid ||
      storedToken.revokedAt
    ) {
      throw new Error("Sessão não registrada corretamente.");
    }

    console.log("Refresh Token registrado com sucesso!");
    console.log("Expiração:", storedToken.expiresAt);

    console.log("\n===== TODOS OS TESTES CONCLUÍDOS =====");
  } catch (error) {
    console.error("\nErro durante o teste:");
    console.error("Mensagem:", error.message);
    console.error("Código:", error.code);

    process.exitCode = 1;
  } finally {
    // Encerra as conexões utilizadas pelo teste.
    await sequelize.close();
  }
}

await testAuthentication();
