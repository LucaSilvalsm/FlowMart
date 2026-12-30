import { UniqueConstraintError } from "sequelize";

import sequelize from "../../config/database.js";

import UserRepository from "./UserRepository.js";
import ProfileRepository from "../Profiles/ProfileRepository.js";
import FreelancerProfileRepository from "../Freelancers/FreelancerProfileRepository.js";
import RefreshTokenRepository from "../Auth/RefreshTokenRepository.js";

import { hashPassword } from "../../utils/PasswordUtils.js";
import AppError from "../../utils/AppError.js";

export default class UserService {
  constructor() {
    // Inicializa os Repositories utilizados pelo Service.
    this.userRepository = new UserRepository();
    this.profileRepository = new ProfileRepository();

    this.freelancerProfileRepository = new FreelancerProfileRepository();

    this.refreshTokenRepository = new RefreshTokenRepository();
  }

  // ==========================================================
  // CADASTRO DE USUÁRIOS
  // ==========================================================

  // Realiza o cadastro de contratantes e freelancers.
  async register(userData) {
    // Valida os dados recebidos.
    if (!userData || typeof userData !== "object" || Array.isArray(userData)) {
      throw new AppError(
        "Dados de cadastro inválidos.",
        400,
        "INVALID_USER_DATA",
      );
    }

    const { name, email, password, role } = userData;

    // Valida o nome do usuário.
    if (typeof name !== "string" || !name.trim() || name.trim().length > 150) {
      throw new AppError("Informe um nome válido.", 400, "INVALID_NAME");
    }

    // Valida o endereço de e-mail.
    if (
      typeof email !== "string" ||
      email.trim().length > 255 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      throw new AppError(
        "Informe um endereço de e-mail válido.",
        400,
        "INVALID_EMAIL",
      );
    }

    // Normaliza o endereço de e-mail e o nome.
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();

    // Define os papéis permitidos no cadastro público.
    const allowedRoles = ["CONTRATANTE", "FREELANCER"];

    // Impede o cadastro público de administradores.
    if (!allowedRoles.includes(role)) {
      throw new AppError(
        "Tipo de usuário inválido para cadastro.",
        400,
        "INVALID_ROLE",
      );
    }

    // Valida o tamanho da senha.
    if (
      typeof password !== "string" ||
      password.length < 15 ||
      password.length > 128
    ) {
      throw new AppError(
        "A senha deve possuir entre 15 e 128 caracteres.",
        400,
        "INVALID_PASSWORD",
      );
    }

    // Verifica se o e-mail já está cadastrado.
    const existingUser =
      await this.userRepository.findUserByEmail(normalizedEmail);

    if (existingUser) {
      throw new AppError(
        "Este e-mail já está cadastrado.",
        409,
        "EMAIL_ALREADY_EXISTS",
      );
    }

    // Gera o hash antes de iniciar a transação.
    const passwordHash = await hashPassword(password);

    try {
      // Inicia a transação responsável pelo cadastro.
      return await sequelize.transaction(async (transaction) => {
        // Cria a identidade do usuário.
        const user = await this.userRepository.createUser(
          {
            email: normalizedEmail,
            passwordHash,
            role,
            status: "PENDING",
          },
          { transaction },
        );

        // Cria o perfil pessoal do usuário.
        const profile = await this.profileRepository.createProfile(
          {
            userId: user.id,
            name: normalizedName,
          },
          { transaction },
        );

        let freelancerProfile = null;

        // Cria o perfil profissional para freelancers.
        if (role === "FREELANCER") {
          freelancerProfile =
            await this.freelancerProfileRepository.createProfile(
              {
                userId: user.id,
              },
              { transaction },
            );
        }

        // Retorna somente os dados autorizados.
        return {
          id: user.id,
          email: user.email,
          role: user.role,
          status: user.status,
          createdAt: user.createdAt,

          profile: {
            id: profile.id,
            name: profile.name,
          },

          freelancerProfile: freelancerProfile
            ? {
                id: freelancerProfile.id,
              }
            : null,
        };
      });
    } catch (error) {
      // Trata cadastros simultâneos com o mesmo e-mail.
      if (
        error instanceof UniqueConstraintError &&
        error.errors?.some((item) => item.path === "email")
      ) {
        throw new AppError(
          "Este e-mail já está cadastrado.",
          409,
          "EMAIL_ALREADY_EXISTS",
        );
      }

      // Propaga os demais erros da aplicação.
      throw error;
    }
  }

  // ==========================================================
  // CONSULTA DE USUÁRIOS
  // ==========================================================

  // Consulta a própria conta do usuário autenticado.
  async getMyAccount(userId) {
    const user = await this.userRepository.findUserById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
    }

    // Impede a consulta de contas não ativas.
    if (user.status !== "ACTIVE") {
      throw new AppError("Conta indisponível.", 403, "ACCOUNT_UNAVAILABLE");
    }

    return this.#buildUserResponse(user);
  }

  // Consulta uma conta mediante autorização administrativa.
  async getUserById(adminId, userId) {
    // Valida o administrador responsável pela operação.
    await this.#validateAdmin(adminId);

    const user = await this.userRepository.findUserById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
    }

    return this.#buildUserResponse(user);
  }

  // ==========================================================
  // GERENCIAMENTO DE USUÁRIOS
  // ==========================================================

  // Bloqueia uma conta e revoga suas sessões.
  async blockUser(adminId, userId) {
    return sequelize.transaction(async (transaction) => {
      // Valida a autorização administrativa.
      await this.#validateAdmin(adminId, { transaction });

      // Busca e bloqueia o registro durante a operação.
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

      // Impede o bloqueio de contas administrativas.
      if (user.role === "ADMIN") {
        throw new AppError(
          "Esta conta administrativa não pode ser bloqueada.",
          403,
          "ADMIN_BLOCK_NOT_ALLOWED",
        );
      }

      // Atualiza o status do usuário.
      await this.userRepository.updateUserStatus(userId, "BLOCKED", {
        transaction,
      });

      // Revoga todas as sessões do usuário bloqueado.
      await this.refreshTokenRepository.revokeAllUserTokens(userId, {
        transaction,
      });

      return {
        id: userId,
        status: "BLOCKED",
      };
    });
  }

  // Desbloqueia uma conta anteriormente bloqueada.
  async unblockUser(adminId, userId) {
    return sequelize.transaction(async (transaction) => {
      // Valida a autorização administrativa.
      await this.#validateAdmin(adminId, { transaction });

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

      // Verifica se o usuário está bloqueado.
      if (user.status !== "BLOCKED") {
        throw new AppError(
          "O usuário não está bloqueado.",
          409,
          "USER_NOT_BLOCKED",
        );
      }

      // Define o status conforme a confirmação do e-mail.
      const newStatus = user.emailVerifiedAt ? "ACTIVE" : "PENDING";

      // Atualiza o status do usuário.
      await this.userRepository.updateUserStatus(userId, newStatus, {
        transaction,
      });

      return {
        id: userId,
        status: newStatus,
      };
    });
  }

  // ==========================================================
  // MÉTODOS AUXILIARES PRIVADOS
  // ==========================================================

  // Verifica se o solicitante possui autorização administrativa.
  async #validateAdmin(adminId, { transaction } = {}) {
    const admin = await this.userRepository.findUserById(adminId, {
      transaction,
    });

    if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") {
      throw new AppError(
        "Você não possui permissão para esta operação.",
        403,
        "ACCESS_DENIED",
      );
    }

    return admin;
  }

  // Organiza os dados autorizados para retorno da aplicação.
  async #buildUserResponse(user) {
    // Busca o perfil pessoal.
    const profile = await this.profileRepository.findProfileByUserId(user.id);

    let freelancerProfile = null;

    // Busca o perfil profissional dos freelancers.
    if (user.role === "FREELANCER") {
      freelancerProfile =
        await this.freelancerProfileRepository.findProfileByUserId(user.id);
    }

    // Retorna somente os dados autorizados.
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,

      profile: profile
        ? {
            id: profile.id,
            name: profile.name,
            phone: profile.phone,
            avatarUrl: profile.avatarUrl,
            city: profile.city,
            state: profile.state,
            bio: profile.bio,
          }
        : null,

      freelancerProfile: freelancerProfile
        ? {
            id: freelancerProfile.id,
            professionalTitle: freelancerProfile.professionalTitle,
            professionalBio: freelancerProfile.professionalBio,
            website: freelancerProfile.website,
            linkedinUrl: freelancerProfile.linkedinUrl,
            githubUrl: freelancerProfile.githubUrl,
            profileVisibility: freelancerProfile.profileVisibility,
            whatsappAlertEnabled: freelancerProfile.whatsappAlertEnabled,
          }
        : null,
    };
  }
}
