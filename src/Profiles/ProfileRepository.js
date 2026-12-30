import Profile from "./ProfileModel.js";

export default class ProfileRepository {
  // Cria um novo perfil no banco de dados.
  async createProfile(profileData, { transaction } = {}) {
    const { userId, name, phone, avatarUrl, city, state, bio } = profileData;

    return Profile.create(
      {
        userId,
        name,
        phone,
        avatarUrl,
        city,
        state,
        bio,
      },
      { transaction },
    );
  }

  // Busca um perfil pelo identificador do usuário.
  async findProfileByUserId(userId, { transaction } = {}) {
    return Profile.findOne({
      where: {
        userId,
      },
      transaction,
    });
  }

  // Busca um perfil pelo seu identificador.
  async findProfileById(id, { transaction } = {}) {
    return Profile.findByPk(id, {
      transaction,
    });
  }

  // Atualiza os dados autorizados de um perfil existente.
  async updateProfile(id, updatedData, { transaction } = {}) {
    const profile = await this.findProfileById(id, { transaction });

    // Retorna nulo caso o perfil não exista.
    if (!profile) {
      return null;
    }

    // Define os campos permitidos para atualização.
    const allowedFields = [
      "name",
      "phone",
      "avatarUrl",
      "city",
      "state",
      "bio",
    ];

    // Filtra os campos permitidos que foram informados.
    const filteredData = Object.fromEntries(
      Object.entries(updatedData).filter(
        ([field, value]) =>
          allowedFields.includes(field) && value !== undefined,
      ),
    );

    // Atualiza somente os campos autorizados.
    return profile.update(filteredData, {
      transaction,
    });
  }

  // Atualiza o telefone pelo identificador do usuário.
  async updatePhoneByUserId(userId, phone, { transaction } = {}) {
    const profile = await this.findProfileByUserId(userId, { transaction });

    // Retorna nulo caso o perfil não exista.
    if (!profile) {
      return null;
    }

    // Atualiza o telefone do usuário.
    return profile.update(
      {
        phone,
      },
      { transaction },
    );
  }
}
