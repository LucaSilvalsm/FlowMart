import FreelancerProfile from "./FreelancerProfileModel.js";

export default class FreelancerProfileRepository {
  // Cria um novo perfil profissional.
  async createProfile(profileData, { transaction } = {}) {
    const {
      userId,
      professionalTitle,
      professionalBio,
      website,
      linkedinUrl,
      githubUrl,
    } = profileData;

    return FreelancerProfile.create(
      {
        userId,
        professionalTitle,
        professionalBio,
        website,
        linkedinUrl,
        githubUrl,
      },
      { transaction },
    );
  }

  // Busca um perfil profissional pelo identificador do usuário.
  async findProfileByUserId(userId, { transaction } = {}) {
    return FreelancerProfile.findOne({
      where: {
        userId,
      },
      transaction,
    });
  }

  // Busca um perfil profissional pelo seu identificador.
  async findProfileById(id, { transaction } = {}) {
    return FreelancerProfile.findByPk(id, {
      transaction,
    });
  }

  // Atualiza os dados profissionais do freelancer.
  async updateProfile(id, updatedData, { transaction } = {}) {
    const profile = await this.findProfileById(id, { transaction });

    // Retorna nulo caso o perfil não exista.
    if (!profile) {
      return null;
    }

    // Define os campos permitidos na atualização.
    const allowedFields = [
      "professionalTitle",
      "professionalBio",
      "website",
      "linkedinUrl",
      "githubUrl",
    ];

    // Filtra somente os campos permitidos e informados.
    const filteredData = Object.fromEntries(
      Object.entries(updatedData).filter(
        ([field, value]) =>
          allowedFields.includes(field) && value !== undefined,
      ),
    );

    // Atualiza os dados profissionais autorizados.
    return profile.update(filteredData, {
      transaction,
    });
  }

  // Atualiza a visibilidade do perfil profissional.
  async updateProfileVisibility(
    userId,
    profileVisibility,
    { transaction } = {},
  ) {
    const profile = await this.findProfileByUserId(userId, { transaction });

    // Retorna nulo caso o perfil não exista.
    if (!profile) {
      return null;
    }

    // Define se o perfil poderá aparecer na vitrine.
    return profile.update(
      {
        profileVisibility,
      },
      { transaction },
    );
  }

  // Atualiza a preferência de alertas via WhatsApp.
  async updateWhatsappAlertPreference(
    userId,
    whatsappAlertEnabled,
    { transaction } = {},
  ) {
    const profile = await this.findProfileByUserId(userId, { transaction });

    // Retorna nulo caso o perfil não exista.
    if (!profile) {
      return null;
    }

    // Atualiza a preferência de recebimento de alertas.
    return profile.update(
      {
        whatsappAlertEnabled,
      },
      { transaction },
    );
  }
}
