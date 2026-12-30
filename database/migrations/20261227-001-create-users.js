import { DataTypes, Sequelize } from "sequelize";

// Executa a migration e cria a tabela de usuários.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        // Cria a tabela responsável pela autenticação dos usuários.
        await queryInterface.createTable("users", {

            // Identificador único do usuário.
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Define o papel e o nível de acesso do usuário.
            role: {
                type: DataTypes.ENUM(
                    "CONTRATANTE",
                    "FREELANCER",
                    "ADMIN"
                ),
                allowNull: false
            },

            // E-mail utilizado para identificação e autenticação.
            email: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true
            },

            // Armazena o hash da senha.
            // Permite valor nulo para usuários de autenticação social.
            password_hash: {
                type: DataTypes.STRING(255),
                allowNull: true
            },

            // Define a situação atual da conta do usuário.
            status: {
                type: DataTypes.ENUM(
                    "PENDING",
                    "ACTIVE",
                    "BLOCKED"
                ),
                allowNull: false,
                defaultValue: "PENDING"
            },

            // Registra a data de confirmação do e-mail.
            email_verified_at: {
                type: DataTypes.DATE,
                allowNull: true
            },

            // Registra a data do último login realizado.
            last_login_at: {
                type: DataTypes.DATE,
                allowNull: true
            },

            // Registra a data de criação da conta.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            },

            // Registra a data da última atualização da conta.
            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

        // Garante que o e-mail seja armazenado em letras minúsculas
        // e sem espaços no início ou no final.
        await queryInterface.sequelize.query(`
            ALTER TABLE users
            ADD CONSTRAINT chk_users_email_normalized
            CHECK (email = LOWER(BTRIM(email)))
        `, { transaction });

    });
}

// Reverte a migration e remove a estrutura criada.
export async function down({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da reversão.
    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela de usuários e seus registros.
        await queryInterface.dropTable("users", { transaction });

        // Remove os tipos ENUM associados à tabela de usuários.
        await queryInterface.sequelize.query(`
            DROP TYPE IF EXISTS "enum_users_role";
            DROP TYPE IF EXISTS "enum_users_status";
        `, { transaction });

    });
}