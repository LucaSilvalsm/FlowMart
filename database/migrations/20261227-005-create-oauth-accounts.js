import { DataTypes, Sequelize } from "sequelize";

// Cria a tabela responsável pelas contas de autenticação social.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        await queryInterface.createTable("oauth_accounts", {

            // Identificador único da associação OAuth.
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Identificador do usuário cadastrado no FlowMark.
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

            // Identifica o provedor de autenticação social.
            provider: {
                type: DataTypes.ENUM("GOOGLE"),
                allowNull: false
            },

            // Identificador único do usuário no provedor externo.
            provider_user_id: {
                type: DataTypes.STRING(255),
                allowNull: false
            },

            // Registra a data de vinculação da conta.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            },

            // Registra a data da última atualização da associação.
            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

        // Impede que a mesma conta externa seja vinculada
        // a diferentes usuários do FlowMark.
        await queryInterface.addConstraint("oauth_accounts", {
            fields: ["provider", "provider_user_id"],
            type: "unique",
            name: "uq_oauth_provider_user",
            transaction
        });

        // Impede que um usuário vincule mais de uma conta
        // do mesmo provedor.
        await queryInterface.addConstraint("oauth_accounts", {
            fields: ["user_id", "provider"],
            type: "unique",
            name: "uq_oauth_user_provider",
            transaction
        });

    });
}

// Reverte a migration e remove a tabela de contas OAuth.
export async function down({ context: queryInterface }) {

    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela e os registros de autenticação social.
        await queryInterface.dropTable(
            "oauth_accounts",
            { transaction }
        );

        // Remove o tipo ENUM associado ao provedor.
        await queryInterface.sequelize.query(`
            DROP TYPE IF EXISTS "enum_oauth_accounts_provider";
        `, { transaction });

    });
}
