import sequelize from "../../config/database.js";

import ProfileRepository from "./ProfileRepository.js";
import UserRepository from "../Users/UserRepository.js";

import AppError from "../../utils/AppError.js";

export default class ProfileService {

    constructor() {

        // Inicializa os Repositories utilizados pelo Service.
        this.profileRepository = new ProfileRepository();
        this.userRepository = new UserRepository();
    }


    // ==========================================================
    // CONSULTA DE PERFIL
    // ==========================================================

    // Consulta o perfil pessoal do usuário autenticado.
    async getMyProfile(userId) {

        // Verifica se a conta do usuário está ativa.
        await this.#validateUser(userId);

        // Busca o perfil pelo identificador do usuário.
        const profile =
            await this.profileRepository.findProfileByUserId(
                userId
            );

        if (!profile) {
            throw new AppError(
                "Perfil não encontrado.",
                404,
                "PROFILE_NOT_FOUND"
            );
        }

        return this.#buildProfileResponse(profile);
    }


    // ==========================================================
    // ATUALIZAÇÃO DE PERFIL
    // ==========================================================

    // Atualiza as informações pessoais do usuário autenticado.
    async updateMyProfile(userId, updatedData) {

        // Valida os campos recebidos.
        const validatedData =
            this.#validateProfileData(updatedData);

        return sequelize.transaction(async (transaction) => {

            // Verifica e bloqueia o registro do usuário.
            await this.#validateUser(
                userId,
                {
                    transaction,
                    lock: true
                }
            );

            // Busca somente o perfil pertencente ao usuário.
            const profile =
                await this.profileRepository.findProfileByUserId(

                    userId,
                    { transaction }
                );

            if (!profile) {
                throw new AppError(
                    "Perfil não encontrado.",
                    404,
                    "PROFILE_NOT_FOUND"
                );
            }

            // Atualiza os dados pessoais autorizados.
            const updatedProfile =
                await this.profileRepository.updateProfile(

                    profile.id,
                    validatedData,
                    { transaction }
                );

            return this.#buildProfileResponse(updatedProfile);
        });
    }


    // Atualiza somente o telefone do usuário autenticado.
    async updateMyPhone(userId, phone) {

        return this.updateMyProfile(
            userId,
            { phone }
        );
    }


    // ==========================================================
    // MÉTODOS AUXILIARES PRIVADOS
    // ==========================================================

    // Verifica se o usuário existe e possui uma conta ativa.
    async #validateUser(
        userId,
        { transaction, lock = false } = {}
    ) {

        const user =
            await this.userRepository.findUserById(

                userId,
                {
                    transaction,
                    lock
                }
            );

        if (!user) {
            throw new AppError(
                "Usuário não encontrado.",
                404,
                "USER_NOT_FOUND"
            );
        }

        if (user.status !== "ACTIVE") {
            throw new AppError(
                "A conta não está ativa.",
                403,
                "ACCOUNT_UNAVAILABLE"
            );
        }

        return user;
    }


    // Valida os dados recebidos para atualização do perfil.
    #validateProfileData(updatedData) {

        if (
            !updatedData ||
            typeof updatedData !== "object" ||
            Array.isArray(updatedData)
        ) {
            throw new AppError(
                "Dados de perfil inválidos.",
                400,
                "INVALID_PROFILE_DATA"
            );
        }

        // Define os campos permitidos para atualização.
        const allowedFields = [
            "name",
            "phone",
            "city",
            "state",
            "bio"
        ];

        const validatedData = {};

        // Valida individualmente os campos recebidos.
        for (const [field, value] of Object.entries(updatedData)) {

            // Impede a atualização de campos não autorizados.
            if (!allowedFields.includes(field)) {
                throw new AppError(
                    "Campo não permitido para atualização.",
                    400,
                    "INVALID_PROFILE_FIELD"
                );
            }

            // Ignora valores não informados.
            if (value === undefined) {
                continue;
            }

            // Valida e normaliza o nome.
            if (field === "name") {

                if (
                    typeof value !== "string" ||
                    !value.trim() ||
                    value.trim().length > 150
                ) {
                    throw new AppError(
                        "Informe um nome válido.",
                        400,
                        "INVALID_NAME"
                    );
                }

                validatedData.name = value.trim();
                continue;
            }

            // Permite remover informações opcionais.
            if (value === null) {
                validatedData[field] = null;
                continue;
            }

            // Valida o tipo dos campos opcionais.
            if (typeof value !== "string") {
                throw new AppError(
                    "Formato de campo inválido.",
                    400,
                    "INVALID_FIELD_TYPE"
                );
            }

            // Valida e normaliza o telefone.
            if (field === "phone") {

                const normalizedPhone =
                    value.trim().replace(/[\s().-]/g, "");

                if (!/^\+?\d{8,15}$/.test(normalizedPhone)) {
                    throw new AppError(
                        "Informe um telefone válido.",
                        400,
                        "INVALID_PHONE"
                    );
                }

                validatedData.phone = normalizedPhone;
            }

            // Valida e normaliza a cidade.
            if (field === "city") {

                if (
                    !value.trim() ||
                    value.trim().length > 100
                ) {
                    throw new AppError(
                        "Informe uma cidade válida.",
                        400,
                        "INVALID_CITY"
                    );
                }

                validatedData.city = value.trim();
            }

            // Valida e normaliza a sigla do estado.
            if (field === "state") {

                const normalizedState =
                    value.trim().toUpperCase();

                if (!/^[A-Z]{2}$/.test(normalizedState)) {
                    throw new AppError(
                        "Informe uma sigla de estado válida.",
                        400,
                        "INVALID_STATE"
                    );
                }

                validatedData.state = normalizedState;
            }

            // Valida a descrição pessoal do usuário.
            if (field === "bio") {

                if (value.trim().length > 2000) {
                    throw new AppError(
                        "A descrição deve possuir até 2000 caracteres.",
                        400,
                        "INVALID_BIO"
                    );
                }

                validatedData.bio = value.trim();
            }
        }

        // Impede atualizações sem nenhum campo informado.
        if (Object.keys(validatedData).length === 0) {
            throw new AppError(
                "Nenhum dado foi informado para atualização.",
                400,
                "EMPTY_UPDATE_DATA"
            );
        }

        return validatedData;
    }


    // Padroniza os dados do perfil retornados pela aplicação.
    #buildProfileResponse(profile) {

        return {
            id: profile.id,
            userId: profile.userId,
            name: profile.name,
            phone: profile.phone,
            avatarUrl: profile.avatarUrl,
            city: profile.city,
            state: profile.state,
            bio: profile.bio,
            createdAt: profile.createdAt,
            updatedAt: profile.updatedAt
        };
    }
}