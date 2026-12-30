import User from "./UserModel.js";

class UserRepository {
  // Cria um novo usuário no banco de dados.
  async createUser(userData, { transaction } = {}) {
    const { role, email, passwordHash, status } = userData;

    return User.create(
      {
        role,
        email: email.trim().toLowerCase(),
        passwordHash,
        status,
      },
      { transaction },
    );
  }

  // Busca um usuário pelo endereço de e-mail.
  async findUserByEmail(email, { transaction } = {}) {
    return User.findOne({
      where: {
        email: email.trim().toLowerCase(),
      },
      transaction,
    });
  }

  // Busca um usuário pelo identificador.
  // Busca um usuário pelo identificador.
  async findUserById(id, { transaction, lock = false } = {}) {
    // O bloqueio exige uma transação ativa.
    if (lock && !transaction) {
      throw new Error("O bloqueio do usuário exige uma transação.");
    }

    return User.findByPk(id, {
      transaction,
      lock: lock ? transaction.LOCK.UPDATE : undefined,
    });
  }

  // Busca os dados necessários para autenticação,
  // incluindo o hash da senha.
  async findUserForAuthentication(email, { transaction } = {}) {
    return User.unscoped().findOne({
      attributes: [
        "id",
        "email",
        "passwordHash",
        "role",
        "status",
        "emailVerifiedAt",
      ],

      where: {
        email: email.trim().toLowerCase(),
      },

      transaction,
    });
  }

  // Atualiza os dados autorizados de um usuário existente.
  async updateUser(id, updatedData, { transaction } = {}) {
    const user = await this.findUserById(id, { transaction });

    if (!user) {
      return null;
    }

    // Define os campos permitidos na atualização genérica.
    const allowedFields = ["email", "status", "emailVerifiedAt", "lastLoginAt"];

    // Remove os campos que não podem ser alterados por este método.
    const filteredData = Object.fromEntries(
      Object.entries(updatedData).filter(([field]) =>
        allowedFields.includes(field),
      ),
    );

    return user.update(filteredData, {
      transaction,
    });
  }

  // Atualiza o hash da senha do usuário.
  async updateUserPassword(id, passwordHash, { transaction } = {}) {
    const user = await this.findUserById(id, { transaction });

    if (!user) {
      return null;
    }

    return user.update(
      {
        passwordHash,
      },
      { transaction },
    );
  }

  // Atualiza a data do último acesso do usuário.
  async updateLastLogin(id, { transaction } = {}) {
    return this.updateUser(
      id,
      {
        lastLoginAt: new Date(),
      },
      { transaction },
    );
  }

  // Registra a confirmação do endereço de e-mail.
  async verifyUserEmail(id, { transaction } = {}) {
    return this.updateUser(
      id,
      {
        emailVerifiedAt: new Date(),
      },
      { transaction },
    );
  }

  // Atualiza a situação da conta do usuário.
  async updateUserStatus(id, status, { transaction } = {}) {
    return this.updateUser(id, { status }, { transaction });
  }
}

export default UserRepository;
