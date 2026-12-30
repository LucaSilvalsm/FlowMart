import { randomUUID } from "node:crypto";

import sequelize from "../../config/database.js";

import UserRepository from "../Users/UserRepository.js";
import RefreshTokenRepository from "./RefreshTokenRepository.js";

import { hashPassword, verifyPassword } from "../../utils/PasswordUtils.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  verifyAccessToken,
} from "../../utils/TokenUtils.js";

import AppError from "../../utils/AppError.js";

export default class AuthService {
  constructor() {
    // Inicializa os Repositories utilizados na autenticação.
    this.userRepository = new UserRepository();

    this.refreshTokenRepository = new RefreshTokenRepository();
  }

  // ==========================================================
  // LOGIN
  // ==========================================================

  // Autentica o usuário utilizando e-mail e senha.
  async login(credentials) {
    if (!credentials || typeof credentials !== "object") {
      throw new AppError("Credenciais inválidas.", 400, "INVALID_CREDENTIALS");
    }

    const { email, password } = credentials;

    // Valida os dados de autenticação.
    if (
      typeof email !== "string" ||
      !email.trim() ||
      email.trim().length > 255 ||
      typeof password !== "string" ||
      !password.length ||
      password.length > 128
    ) {
      throw new AppError("Credenciais inválidas.", 400, "INVALID_CREDENTIALS");
    }

    // Normaliza o endereço de e-mail.
    const normalizedEmail = email.trim().toLowerCase();

    // Busca os dados necessários para autenticação.
    const user =
      await this.userRepository.findUserForAuthentication(normalizedEmail);

    // Impede o login de usuários inexistentes ou sem senha.
    if (!user || !user.passwordHash) {
      // Executa uma operação de hash para reduzir diferenças
      // de tempo entre usuários existentes e inexistentes.
      await hashPassword(password);

      throw new AppError(
        "E-mail ou senha inválidos.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    // Verifica a senha utilizando Argon2.
    const passwordIsValid = await verifyPassword(password, user.passwordHash);

    if (!passwordIsValid) {
      throw new AppError(
        "E-mail ou senha inválidos.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    // Inicia a transação de criação da sessão.
    return sequelize.transaction(async (transaction) => {
      // Bloqueia o usuário durante a criação da sessão.
      const currentUser = await this.userRepository.findUserById(
        user.id,

        {
          transaction,
          lock: true,
        },
      );

      if (!currentUser) {
        throw new AppError(
          "Credenciais inválidas.",
          401,
          "INVALID_CREDENTIALS",
        );
      }

      // Confirma que as credenciais não foram alteradas
      // após a validação inicial da senha.
      const currentCredentials =
        await this.userRepository.findUserForAuthentication(normalizedEmail, {
          transaction,
        });

      if (
        !currentCredentials ||
        currentCredentials.id !== currentUser.id ||
        currentCredentials.passwordHash !== user.passwordHash
      ) {
        throw new AppError(
          "Credenciais inválidas.",
          401,
          "INVALID_CREDENTIALS",
        );
      }

      // Valida a situação atual da conta.
      this.#validateAccountStatus(currentUser);

      // Cria uma família de tokens para a nova sessão.
      const familyId = randomUUID();

      // Gera e registra os tokens de autenticação.
      const tokens = await this.#createSession(currentUser, familyId, {
        transaction,
      });

      // Registra a data do último login.
      await this.userRepository.updateLastLogin(currentUser.id, {
        transaction,
      });

      // Retorna os dados seguros da autenticação.
      return {
        ...tokens,

        user: {
          id: currentUser.id,
          email: currentUser.email,
          role: currentUser.role,
          status: currentUser.status,
        },
      };
    });
  }

  // ==========================================================
  // RENOVAÇÃO DOS TOKENS
  // ==========================================================

  // Renova a autenticação utilizando um Refresh Token.
  async refresh(refreshToken) {
    // Gera o hash do token recebido.
    const tokenHash = this.#getRefreshTokenHash(refreshToken);

    // Localiza o registro inicial para identificar o usuário.
    const initialToken =
      await this.refreshTokenRepository.findTokenByHash(tokenHash);

    if (!initialToken) {
      throw new AppError(
        "Refresh Token inválido.",
        401,
        "INVALID_REFRESH_TOKEN",
      );
    }

    const result = await sequelize.transaction(async (transaction) => {
      // Bloqueia primeiro o usuário para manter
      // a mesma ordem de bloqueio das demais operações.
      const user = await this.userRepository.findUserById(
        initialToken.userId,

        {
          transaction,
          lock: true,
        },
      );

      // Impede a renovação da sessão de usuários inexistentes,
      // inativos, bloqueados ou com e-mail não confirmado.
      if (!user || user.status !== "ACTIVE" || !user.emailVerifiedAt) {
        return null;
      }

      // Consulta novamente o token, agora com bloqueio.
      const storedToken = await this.refreshTokenRepository.findTokenByHash(
        tokenHash,

        {
          transaction,
          lock: true,
        },
      );

      if (!storedToken || storedToken.userId !== user.id) {
        return null;
      }

      // Identifica a reutilização de um token revogado.
      if (storedToken.revokedAt) {
        // Revoga todos os tokens da mesma família.
        await this.refreshTokenRepository.revokeTokensByFamilyId(
          storedToken.familyId,
          { transaction },
        );

        return null;
      }

      // Verifica se o token está expirado.
      if (storedToken.expiresAt.getTime() <= Date.now()) {
        return null;
      }

      // Revoga o Refresh Token utilizado na renovação.
      await this.refreshTokenRepository.revokeToken(storedToken.id, {
        transaction,
      });

      // Gera novos tokens mantendo a mesma família
      // e o prazo original de expiração da sessão.
      return this.#createSession(
        user,
        storedToken.familyId,

        {
          transaction,
          expiresAt: storedToken.expiresAt,
        },
      );
    });

    // Lança o erro somente após finalizar a transação,
    // preservando possíveis revogações realizadas.
    if (!result) {
      throw new AppError(
        "Sessão inválida ou expirada.",
        401,
        "INVALID_SESSION",
      );
    }

    return result;
  }

  // ==========================================================
  // LOGOUT
  // ==========================================================

  // Encerra a sessão associada ao Refresh Token informado.
  async logout(refreshToken) {
    let tokenHash;

    // Permite que o logout seja executado novamente
    // mesmo quando o token não for mais válido.
    try {
      tokenHash = hashRefreshToken(refreshToken);
    } catch {
      return { success: true };
    }

    const storedToken =
      await this.refreshTokenRepository.findTokenByHash(tokenHash);

    if (!storedToken) {
      return { success: true };
    }

    return sequelize.transaction(async (transaction) => {
      // Bloqueia o usuário durante a revogação da sessão.
      const user = await this.userRepository.findUserById(
        storedToken.userId,

        {
          transaction,
          lock: true,
        },
      );

      if (!user) {
        return { success: true };
      }

      // Revoga toda a família de tokens da sessão.
      await this.refreshTokenRepository.revokeTokensByFamilyId(
        storedToken.familyId,
        { transaction },
      );

      return {
        success: true,
      };
    });
  }
  // ==========================================================
  // VALIDAÇÃO DA AUTENTICAÇÃO
  // ==========================================================

  // Valida o Access Token e confirma a situação atual da sessão.
  async authenticateAccessToken(accessToken) {
    let payload;

    try {
      // Verifica a assinatura, expiração, emissor,
      // destinatário e claims obrigatórias do JWT.
      payload = await verifyAccessToken(accessToken);
    } catch {
      // Não expõe detalhes internos da validação criptográfica.
      throw new AppError(
        "Access Token inválido ou expirado.",
        401,
        "INVALID_ACCESS_TOKEN",
      );
    }

    // Valida o formato dos identificadores do usuário e da sessão.
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(payload.sub) || !uuidPattern.test(payload.sid)) {
      throw new AppError("Access Token inválido.", 401, "INVALID_ACCESS_TOKEN");
    }

    // Recupera o estado atual do usuário no banco de dados.
    const user = await this.userRepository.findUserById(payload.sub);

    // Impede a autenticação de usuários inexistentes.
    if (!user) {
      throw new AppError("Sessão inválida.", 401, "INVALID_SESSION");
    }

    // Valida a situação atual da conta.
    this.#validateAccountStatus(user);

    // Confirma se a família de tokens ainda possui
    // uma sessão ativa pertencente ao usuário.
    const activeSession =
      await this.refreshTokenRepository.findActiveTokenByFamilyId(
        user.id,
        payload.sid,
      );

    if (!activeSession) {
      throw new AppError(
        "Sessão inválida ou expirada.",
        401,
        "INVALID_SESSION",
      );
    }

    // Retorna somente os dados autorizados do usuário.
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      sessionId: payload.sid,
    };
  }

  // Encerra todas as sessões do usuário autenticado.
  async logoutAll(userId) {
    return sequelize.transaction(async (transaction) => {
      // Bloqueia o usuário durante a revogação.
      const user = await this.userRepository.findUserById(
        userId,

        {
          transaction,
          lock: true,
        },
      );

      if (!user) {
        throw new AppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
      }

      // Revoga todos os Refresh Tokens do usuário.
      const revokedTokens =
        await this.refreshTokenRepository.revokeAllUserTokens(userId, {
          transaction,
        });

      return {
        success: true,
        revokedTokens,
      };
    });
  }

  // ==========================================================
  // MÉTODOS AUXILIARES PRIVADOS
  // ==========================================================

  // Valida se a conta está autorizada a autenticar-se.
  #validateAccountStatus(user) {
    if (user.status === "BLOCKED") {
      throw new AppError("Esta conta está bloqueada.", 403, "ACCOUNT_BLOCKED");
    }

    if (user.status === "PENDING") {
      throw new AppError(
        "Confirme seu endereço de e-mail.",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }

    if (user.status !== "ACTIVE") {
      throw new AppError("Conta indisponível.", 403, "ACCOUNT_UNAVAILABLE");
    }

    // Garante que contas ativas possuam e-mail confirmado.
    if (!user.emailVerifiedAt) {
      throw new AppError(
        "Confirme seu endereço de e-mail.",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }
  }

  // Gera os tokens e registra a sessão no banco de dados.
  async #createSession(user, familyId, { transaction, expiresAt } = {}) {
    // Gera o novo Refresh Token.
    const refresh = generateRefreshToken({ expiresAt });

    // Registra somente o hash do Refresh Token.
    await this.refreshTokenRepository.createToken(
      {
        userId: user.id,
        familyId,
        tokenHash: refresh.tokenHash,
        expiresAt: refresh.expiresAt,
      },
      { transaction },
    );

    // Gera o Access Token associado à sessão.
    const accessToken = await generateAccessToken({
      userId: user.id,
      familyId,
    });

    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      tokenType: "Bearer",
    };
  }

  // Valida o formato e gera o hash do Refresh Token.
  #getRefreshTokenHash(refreshToken) {
    try {
      return hashRefreshToken(refreshToken);
    } catch {
      throw new AppError(
        "Refresh Token inválido.",
        401,
        "INVALID_REFRESH_TOKEN",
      );
    }
  }
}
