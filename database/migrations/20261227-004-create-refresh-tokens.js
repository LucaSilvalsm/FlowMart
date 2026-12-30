import { DataTypes, Sequelize } from "sequelize";

// Cria a tabela responsável pelo gerenciamento dos Refresh Tokens.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        await queryInterface.createTable("refresh_tokens", {

            // Identificador único do registro de autenticação.
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Identificador do usuário proprietário do token.
            user_id: {
                type: DataTypes.UUID,
                allowNull: false,

                // Estabelece o relacionamento com a tabela users.
                references: {
                    model: "users",
                    key: "id"
                },

                onDelete: "CASCADE",
                onUpdate: "CASCADE"
            },

            // Identifica os tokens pertencentes à mesma sessão.
            family_id: {
                type: DataTypes.UUID,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Armazena somente o hash do Refresh Token.
            token_hash: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true
            },

            // Registra a data de expiração do token.
            expires_at: {
                type: DataTypes.DATE,
                allowNull: false
            },

            // Registra a data de revogação do token.
            // Um valor nulo indica que ainda não foi revogado.
            revoked_at: {
                type: DataTypes.DATE,
                allowNull: true
            },

            // Registra a data de criação do token.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

        // Cria um índice para otimizar consultas por usuário.
        await queryInterface.addIndex(
            "refresh_tokens",
            ["user_id"],
            {
                name: "idx_refresh_tokens_user_id",
                transaction
            }
        );

        // Cria um índice para consultas e revogações por sessão.
        await queryInterface.addIndex(
            "refresh_tokens",
            ["family_id"],
            {
                name: "idx_refresh_tokens_family_id",
                transaction
            }
        );

    });
}

// Reverte a migration e remove a tabela de Refresh Tokens.
export async function down({ context: queryInterface }) {

    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela, seus registros e índices associados.
        await queryInterface.dropTable(
            "refresh_tokens",
            { transaction }
        );

    });
}
