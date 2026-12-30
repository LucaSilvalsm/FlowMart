import { DataTypes, Sequelize } from "sequelize";

// Executa a migration e cria a tabela de perfis.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        // Cria a tabela responsável pelos dados pessoais dos usuários.
        await queryInterface.createTable("profiles", {

            // Identificador único do perfil.
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Identificador do usuário proprietário do perfil.
            user_id: {
                type: DataTypes.UUID,
                allowNull: false,
                unique: true,

                // Define o relacionamento com a tabela de usuários.
                references: {
                    model: "users",
                    key: "id"
                },

                // Remove o perfil caso o usuário seja excluído.
                onDelete: "CASCADE",

                // Atualiza a referência caso o identificador seja alterado.
                onUpdate: "CASCADE"
            },

            // Nome completo do usuário.
            name: {
                type: DataTypes.STRING(150),
                allowNull: false
            },

            // Telefone de contato do usuário.
            phone: {
                type: DataTypes.STRING(20),
                allowNull: true
            },

            // Endereço da imagem de perfil.
            avatar_url: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Cidade de residência do usuário.
            city: {
                type: DataTypes.STRING(100),
                allowNull: true
            },

            // Sigla do estado de residência.
            state: {
                type: DataTypes.CHAR(2),
                allowNull: true
            },

            // Descrição pessoal do usuário.
            bio: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Data de criação do perfil.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            },

            // Data da última atualização do perfil.
            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

    });
}

// Reverte a migration e remove a tabela de perfis.
export async function down({ context: queryInterface }) {

    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela de perfis e seus registros.
        await queryInterface.dropTable("profiles", { transaction });

    });
}