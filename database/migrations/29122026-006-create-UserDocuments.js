import { DataTypes, Sequelize } from "sequelize";

// Executa a migration e cria a tabela de identificação cadastral.
export async function up({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da migration.
    await queryInterface.sequelize.transaction(async (transaction) => {

        // Cria a tabela responsável pela identificação fiscal dos usuários.
        await queryInterface.createTable("user_documents", {

            // Identificador único do documento cadastrado.
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: Sequelize.literal("gen_random_uuid()")
            },

            // Identifica o usuário proprietário do documento.
            user_id: {
                type: DataTypes.UUID,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id"
                },

                // Impede a exclusão do usuário enquanto
                // existir um documento vinculado.
                onDelete: "RESTRICT",
                onUpdate: "CASCADE"
            },

            // Define se o usuário é pessoa física ou jurídica.
            person_type: {
                type: DataTypes.STRING(2),
                allowNull: false
            },

            // Define o tipo de documento cadastrado.
            document_type: {
                type: DataTypes.STRING(4),
                allowNull: false
            },

            // Armazena o identificador criptográfico do documento,
            // gerado através do algoritmo HMAC-SHA256.
            // O documento original não é armazenado.
            document_fingerprint: {
                type: DataTypes.STRING(64),
                allowNull: false
            },

            // Armazena os quatro últimos caracteres do documento
            // para permitir sua apresentação de forma mascarada.
            document_last4: {
                type: DataTypes.STRING(4),
                allowNull: false
            },

            // Registra a data de comprovação da titularidade.
            // Permanece nulo enquanto não houver verificação.
            verified_at: {
                type: DataTypes.DATE,
                allowNull: true
            },

            // Registra a data de cadastro do documento.
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            },

            // Registra a data da última atualização.
            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
            }

        }, { transaction });

        // Garante que cada usuário possua somente um documento.
        await queryInterface.addConstraint("user_documents", {
            fields: ["user_id"],
            type: "unique",
            name: "uq_user_documents_user_id",
            transaction
        });

        // Garante que o mesmo documento não seja cadastrado
        // em contas diferentes, independentemente da role.
        await queryInterface.addConstraint("user_documents", {
            fields: [
                "document_type",
                "document_fingerprint"
            ],
            type: "unique",
            name: "uq_user_documents_document",
            transaction
        });

        // Garante a compatibilidade entre o tipo de pessoa
        // e o tipo de documento informado.
        await queryInterface.sequelize.query(`
            ALTER TABLE user_documents
            ADD CONSTRAINT chk_user_documents_person_type
            CHECK (
                (person_type = 'PF' AND document_type = 'CPF')
                OR
                (person_type = 'PJ' AND document_type = 'CNPJ')
            )
        `, { transaction });

        // Garante que o fingerprint possua exatamente
        // 64 caracteres hexadecimais em letras minúsculas.
        await queryInterface.sequelize.query(`
            ALTER TABLE user_documents
            ADD CONSTRAINT chk_user_documents_fingerprint
            CHECK (
                document_fingerprint ~ '^[0-9a-f]{64}$'
            )
        `, { transaction });

        // Valida o formato dos quatro últimos caracteres.
        // CPF possui somente números.
        // CNPJ pode possuir letras nas duas primeiras posições
        // do sufixo, mantendo os dois dígitos verificadores numéricos.
        await queryInterface.sequelize.query(`
            ALTER TABLE user_documents
            ADD CONSTRAINT chk_user_documents_last4
            CHECK (
                (
                    document_type = 'CPF'
                    AND document_last4 ~ '^[0-9]{4}$'
                )
                OR
                (
                    document_type = 'CNPJ'
                    AND document_last4 ~ '^[A-Z0-9]{2}[0-9]{2}$'
                )
            )
        `, { transaction });

    });
}

// Reverte a migration e remove a tabela de identificação cadastral.
export async function down({ context: queryInterface }) {

    // Inicia uma transação para garantir a integridade da reversão.
    await queryInterface.sequelize.transaction(async (transaction) => {

        // Remove a tabela, suas constraints e seus registros.
        await queryInterface.dropTable("user_documents", {
            transaction
        });

    });
}
