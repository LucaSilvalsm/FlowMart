import RefreshToken from "./RefreshTokenModel.js";
import { Op } from "sequelize";

export default class RefreshTokenRepository {
  // Registra um novo Refresh Token no banco de dados.
  async createToken(tokenData, { transaction } = {}) {
    const { userId, familyId, tokenHash, expiresAt } = tokenData;

    return RefreshToken.create(
      {
        userId,
        familyId,
        tokenHash,
        expiresAt,
      },
      { transaction },
    );
  }

  // Busca um Refresh Token pelo seu identificador.
  async findTokenById(id, { transaction } = {}) {
    return RefreshToken.findByPk(id, {
      transaction,
    });
  }
  // Busca um token ativo pertencente à sessão do usuário.
  async findActiveTokenByFamilyId(userId, familyId, { transaction } = {}) {
    return RefreshToken.findOne({
      where: {
        // Identifica o proprietário da sessão.
        userId,

        // Identifica a família de tokens.
        familyId,

        // Garante que o token não esteja revogado.
        revokedAt: null,

        // Garante que o token ainda não esteja expirado.
        expiresAt: {
          [Op.gt]: new Date(),
        },
      },

      // Retorna somente o identificador necessário
      // para confirmar a existência de uma sessão ativa.
      attributes: ["id"],

      transaction,

      logging: false,
    });
  }

  // Busca um Refresh Token pelo hash armazenado.
  // Permite bloquear o registro durante uma transação.
  async findTokenByHash(tokenHash, { transaction, lock = false } = {}) {
    // O bloqueio de registros exige uma transação ativa.
    if (lock && !transaction) {
      throw new Error("O bloqueio do token exige uma transação.");
    }

    return RefreshToken.findOne({
      where: {
        tokenHash,
      },

      transaction,

      // Impede alterações concorrentes durante a rotação.
      lock: lock ? transaction.LOCK.UPDATE : undefined,
    });
  }

  // Busca os registros de autenticação de um usuário.
  async findTokensByUserId(userId, { transaction } = {}) {
    return RefreshToken.findAll({
      where: {
        userId,
      },

      // Ordena os registros mais recentes primeiro.
      order: [["createdAt", "DESC"]],

      transaction,
    });
  }

  // Revoga um Refresh Token específico.
  async revokeToken(id, { transaction } = {}) {
    const [affectedRows] = await RefreshToken.update(
      {
        revokedAt: new Date(),
      },
      {
        where: {
          id,
          revokedAt: null,
        },

        transaction,
      },
    );

    // Retorna verdadeiro quando um token foi revogado.
    return affectedRows > 0;
  }

  // Revoga todos os tokens de uma mesma família.
  async revokeTokensByFamilyId(familyId, { transaction } = {}) {
    const [affectedRows] = await RefreshToken.update(
      {
        revokedAt: new Date(),
      },
      {
        where: {
          familyId,
          revokedAt: null,
        },

        transaction,
      },
    );

    // Retorna a quantidade de tokens revogados.
    return affectedRows;
  }

  // Revoga todos os Refresh Tokens de um usuário.
  async revokeAllUserTokens(userId, { transaction } = {}) {
    const [affectedRows] = await RefreshToken.update(
      {
        revokedAt: new Date(),
      },
      {
        where: {
          userId,
          revokedAt: null,
        },

        transaction,
      },
    );

    // Retorna a quantidade de registros revogados.
    return affectedRows;
  }
}
