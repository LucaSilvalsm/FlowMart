import sequelize from "../../config/database.js";

import FreelancerProfileRepository from "./FreelancerProfileRepository.js";
import UserRepository from "../Users/UserRepository.js";

import AppError from "../../utils/AppError.js";

export default class FreelancerProfileService {
  constructor() {
    // Inicializa os Repositories utilizados pelo Service.
    this.freelancerProfileRepository = new FreelancerProfileRepository();

    this.userRepository = new UserRepository();
  }

  // ==========================================================
  // CONSULTA DO PERFIL PROFISSIONAL
  // ==========================================================

  // Consulta o próprio perfil profissional.
  async getMyProfile(userId) {
    const profile = await this.#getOwnProfile(userId);

    return this.#buildProfileResponse(profile);
  }

  // ==========================================================
  // ATUALIZAÇÃO DO PERFIL PROFISSIONAL
  // ==========================================================

  // Atualiza as informações profissionais do freelancer.
  async updateMyProfile(userId, updatedData) {
    // Valida os dados recebidos.
    const validatedData = this.#validateProfileData(updatedData);

    return sequelize.transaction(async (transaction) => {
      // Valida o usuário e busca seu perfil profissional.
      const profile = await this.#getOwnProfile(
        userId,

        {
          transaction,
          lock: true,
        },
      );

      // Atualiza somente o perfil pertencente ao usuário.
      const updatedProfile =
        await this.freelancerProfileRepository.updateProfile(
          profile.id,
          validatedData,
          { transaction },
        );

      return this.#buildProfileResponse(updatedProfile);
    });
  }

  // ==========================================================
  // CONFIGURAÇÕES DO PERFIL
  // ==========================================================

  // Atualiza a visibilidade do perfil profissional.
  async updateMyVisibility(userId, profileVisibility) {
    // Valida o tipo da configuração recebida.
    if (typeof profileVisibility !== "boolean") {
      throw new AppError(
        "A visibilidade deve ser verdadeira ou falsa.",
        400,
        "INVALID_PROFILE_VISIBILITY",
      );
    }

    return sequelize.transaction(async (transaction) => {
      // Valida a conta e a existência do perfil.
      await this.#getOwnProfile(
        userId,

        {
          transaction,
          lock: true,
        },
      );

      // Atualiza a preferência de visibilidade.
      const profile =
        await this.freelancerProfileRepository.updateProfileVisibility(
          userId,
          profileVisibility,
          { transaction },
        );

      return this.#buildProfileResponse(profile);
    });
  }

  // Atualiza a preferência de notificações via WhatsApp.
  async updateMyWhatsappPreference(userId, whatsappAlertEnabled) {
    // Valida a preferência informada.
    if (typeof whatsappAlertEnabled !== "boolean") {
      throw new AppError(
        "A preferência de alertas deve ser verdadeira ou falsa.",
        400,
        "INVALID_WHATSAPP_PREFERENCE",
      );
    }

    return sequelize.transaction(async (transaction) => {
      // Valida a conta e a existência do perfil.
      await this.#getOwnProfile(
        userId,

        {
          transaction,
          lock: true,
        },
      );

      // Registra a preferência de recebimento de alertas.
      const profile =
        await this.freelancerProfileRepository.updateWhatsappAlertPreference(
          userId,
          whatsappAlertEnabled,
          { transaction },
        );

      return this.#buildProfileResponse(profile);
    });
  }

  // ==========================================================
  // MÉTODOS AUXILIARES PRIVADOS
  // ==========================================================

  // Valida o freelancer e busca seu próprio perfil profissional.
  async #getOwnProfile(userId, { transaction, lock = false } = {}) {
    const user = await this.userRepository.findUserById(
      userId,

      {
        transaction,
        lock,
      },
    );

    // Verifica se o usuário existe.
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
    }

    // Verifica se a conta está ativa.
    if (user.status !== "ACTIVE") {
      throw new AppError("A conta não está ativa.", 403, "ACCOUNT_UNAVAILABLE");
    }

    // Impede o acesso de usuários que não são freelancers.
    if (user.role !== "FREELANCER") {
      throw new AppError(
        "Esta operação é exclusiva para freelancers.",
        403,
        "INVALID_USER_ROLE",
      );
    }

    // Busca o perfil profissional vinculado ao usuário.
    const profile = await this.freelancerProfileRepository.findProfileByUserId(
      userId,
      { transaction },
    );

    if (!profile) {
      throw new AppError(
        "Perfil profissional não encontrado.",
        404,
        "FREELANCER_PROFILE_NOT_FOUND",
      );
    }

    return profile;
  }

  // Valida os dados profissionais recebidos.
  #validateProfileData(updatedData) {
    if (
      !updatedData ||
      typeof updatedData !== "object" ||
      Array.isArray(updatedData)
    ) {
      throw new AppError(
        "Dados profissionais inválidos.",
        400,
        "INVALID_FREELANCER_DATA",
      );
    }

    // Define os campos autorizados para atualização.
    const allowedFields = [
      "professionalTitle",
      "professionalBio",
      "website",
      "linkedinUrl",
      "githubUrl",
    ];

    const validatedData = {};

    // Valida individualmente os campos recebidos.
    for (const [field, value] of Object.entries(updatedData)) {
      // Impede alterações em campos não autorizados.
      if (!allowedFields.includes(field)) {
        throw new AppError(
          "Campo não permitido para atualização.",
          400,
          "INVALID_PROFILE_FIELD",
        );
      }

      // Ignora valores não informados.
      if (value === undefined) {
        continue;
      }

      // Permite remover informações opcionais.
      if (value === null) {
        validatedData[field] = null;
        continue;
      }

      // Valida o tipo dos campos.
      if (typeof value !== "string") {
        throw new AppError(
          "Formato de campo inválido.",
          400,
          "INVALID_FIELD_TYPE",
        );
      }

      // Valida o título profissional.
      if (field === "professionalTitle") {
        if (!value.trim() || value.trim().length > 150) {
          throw new AppError(
            "Informe um título profissional válido.",
            400,
            "INVALID_PROFESSIONAL_TITLE",
          );
        }

        validatedData.professionalTitle = value.trim();
      }

      // Valida a descrição profissional.
      if (field === "professionalBio") {
        if (value.trim().length > 5000) {
          throw new AppError(
            "A descrição profissional deve possuir até 5000 caracteres.",
            400,
            "INVALID_PROFESSIONAL_BIO",
          );
        }

        validatedData.professionalBio = value.trim();
      }

      // Valida o endereço do site profissional.
      if (field === "website") {
        validatedData.website = this.#validateUrl(value);
      }

      // Valida o endereço do LinkedIn.
      if (field === "linkedinUrl") {
        validatedData.linkedinUrl = this.#validateUrl(value, "linkedin.com");
      }

      // Valida o endereço do GitHub.
      if (field === "githubUrl") {
        validatedData.githubUrl = this.#validateUrl(value, "github.com");
      }
    }

    // Impede atualizações sem dados informados.
    if (Object.keys(validatedData).length === 0) {
      throw new AppError(
        "Nenhum dado profissional foi informado.",
        400,
        "EMPTY_UPDATE_DATA",
      );
    }

    return validatedData;
  }

  // Valida os endereços de sites e redes profissionais.
  #validateUrl(value, allowedDomain = null) {
    try {
      const url = new URL(value.trim());

      // Permite somente endereços HTTPS sem credenciais.
      if (url.protocol !== "https:" || url.username || url.password) {
        throw new Error("Endereço inválido.");
      }

      // Valida o domínio quando houver uma restrição.
      if (
        allowedDomain &&
        url.hostname !== allowedDomain &&
        !url.hostname.endsWith(`.${allowedDomain}`)
      ) {
        throw new Error("Domínio não permitido.");
      }

      // Limita o tamanho do endereço armazenado.
      if (url.href.length > 2048) {
        throw new Error("Endereço muito longo.");
      }

      return url.href;
    } catch {
      throw new AppError(
        "Informe um endereço HTTPS válido.",
        400,
        "INVALID_PROFILE_URL",
      );
    }
  }

  // Padroniza os dados profissionais retornados pela aplicação.
  #buildProfileResponse(profile) {
    return {
      id: profile.id,
      userId: profile.userId,
      professionalTitle: profile.professionalTitle,
      professionalBio: profile.professionalBio,
      website: profile.website,
      linkedinUrl: profile.linkedinUrl,
      githubUrl: profile.githubUrl,
      profileVisibility: profile.profileVisibility,
      whatsappAlertEnabled: profile.whatsappAlertEnabled,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }
}
