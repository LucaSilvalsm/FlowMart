import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";

// Define o Model responsável pelo gerenciamento de sessões.
const RefreshToken = sequelize.define("RefreshToken", {

    // Identificador único do registro.
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },

    // Identificador do usuário proprietário do token.
    userId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: "user_id"
    },

    // Identifica a família de tokens da mesma sessão.
    familyId: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        allowNull: false,
        field: "family_id"
    },

    // Armazena o hash do Refresh Token.
    tokenHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
        field: "token_hash"
    },

    // Define quando o token deixará de ser válido.
    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: "expires_at"
    },

    // Registra quando o token foi revogado.
    revokedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "revoked_at"
    },

    // Registra a data de criação do token.
    createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "created_at"
    }

}, {

    // Define o nome da tabela no PostgreSQL.
    tableName: "refresh_tokens",

    // Desabilita a geração automática de createdAt e updatedAt.
    // O campo createdAt foi definido manualmente.
    timestamps: false,

    // Utiliza snake_case nas colunas do banco.
    underscored: true,

    // Evita retornar o hash nas consultas convencionais.
    defaultScope: {
        attributes: {
            exclude: ["tokenHash"]
        }
    }

});

// Disponibiliza o Model para os demais módulos.
export default RefreshToken;