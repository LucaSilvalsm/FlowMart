import { DataTypes, Sequelize } from "sequelize";

// Cria a tabela responsável pelos perfis profissionais.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        await queryInterface.createTable("freelancer_profiles", {

            // Identificador único do perfil profissional.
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

                // Estabelece o relacionamento com a tabela users.
                references: {
                    model: "users",
                    key: "id"
                },

                onDelete: "CASCADE",
                onUpdate: "CASCADE"
            },

            // Título profissional do freelancer.
            professional_title: {
                type: DataTypes.STRING(150),
                allowNull: true
            },

            // Descrição da experiência profissional.
            professional_bio: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Endereço do site pessoal ou profissional.
            website: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Endereço do perfil no LinkedIn.
            linkedin_url: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Endereço do perfil no GitHub.
            github_url: {
                type: DataTypes.TEXT,
                allowNull: true
            },

            // Preferência de recebimento de alertas via WhatsApp.
            whatsapp_alert_enabled: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false
            },

            // Define se o perfil pode aparecer na vitrine pública.
            profile_visibility: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true
            },

            // Data de criação do perfil profissional.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            },

            // Data da última atualização do perfil profissional.
            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

    });
}

// Reverte a migration e remove a tabela de perfis profissionais.
export async function down({ context: queryInterface }) {

    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela e seus registros.
        await queryInterface.dropTable(
            "freelancer_profiles",
            { transaction }
        );

    });
}