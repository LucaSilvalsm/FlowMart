import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";

// Define o Model responsável pela autenticação social.
const OAuthAccount = sequelize.define("OAuthAccount", {

    // Identificador único da associação OAuth.
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },

    // Identificador do usuário cadastrado no FlowMark.
    userId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: "user_id"
    },

    // Identifica o provedor de autenticação social.
    provider: {
        type: DataTypes.ENUM("GOOGLE"),
        allowNull: false
    },

    // Identificador único do usuário no provedor externo.
    providerUserId: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "provider_user_id"
    }

}, {

    // Define o nome da tabela no PostgreSQL.
    tableName: "oauth_accounts",

    // Habilita o gerenciamento das datas.
    timestamps: true,

    // Utiliza snake_case nas colunas do banco.
    underscored: true

});

// Disponibiliza o Model para o módulo de autenticação.
export default OAuthAccount;