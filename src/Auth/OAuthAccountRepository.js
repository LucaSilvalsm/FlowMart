import OAuthAccount from "./OAuthAccountModel.js";

export default class OAuthAccountRepository {
  // Vincula uma conta de autenticação social a um usuário.
  async createOAuthAccount(accountData, { transaction } = {}) {
    const { userId, provider, providerUserId } = accountData;

    return OAuthAccount.create(
      {
        userId,
        provider,
        providerUserId,
      },
      { transaction },
    );
  }

  // Busca uma conta OAuth pelo seu identificador.
  async findOAuthAccountById(id, { transaction } = {}) {
    return OAuthAccount.findByPk(id, {
      transaction,
    });
  }

  // Busca uma conta pelo provedor e pelo identificador externo.
  // Utilizado durante o processo de autenticação social.
  async findByProviderAndProviderUserId(
    provider,
    providerUserId,
    { transaction } = {},
  ) {
    return OAuthAccount.findOne({
      where: {
        provider,
        providerUserId,
      },

      transaction,
    });
  }

  // Verifica se o usuário possui uma conta vinculada
  // ao provedor informado.
  async findByUserIdAndProvider(userId, provider, { transaction } = {}) {
    return OAuthAccount.findOne({
      where: {
        userId,
        provider,
      },

      transaction,
    });
  }

  // Busca todas as contas externas vinculadas ao usuário.
  async findAccountsByUserId(userId, { transaction } = {}) {
    return OAuthAccount.findAll({
      where: {
        userId,
      },

      order: [["createdAt", "DESC"]],

      transaction,
    });
  }

  // Remove o vínculo entre o usuário e uma conta externa.
  async deleteOAuthAccount(userId, provider, { transaction } = {}) {
    const affectedRows = await OAuthAccount.destroy({
      where: {
        userId,
        provider,
      },

      transaction,
    });

    // Retorna verdadeiro caso o vínculo tenha sido removido.
    return affectedRows > 0;
  }
}
