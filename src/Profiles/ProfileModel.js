import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";

// Define o Model responsável pelos dados pessoais dos usuários.
const Profile = sequelize.define("Profile", {

    // Identificador único do perfil.
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },

    // Identificador do usuário associado ao perfil.
    userId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        field: "user_id"
    },

    // Nome completo do usuário.
    name: {
        type: DataTypes.STRING(150),
        allowNull: false,

        validate: {
            notEmpty: {
                msg: "O nome deve ser informado."
            }
        }
    },

    // Telefone de contato.
    phone: {
        type: DataTypes.STRING(20),
        allowNull: true
    },

    // Endereço da imagem de perfil.
    avatarUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "avatar_url"
    },

    // Cidade de residência.
    city: {
        type: DataTypes.STRING(100),
        allowNull: true
    },

    // Sigla do estado.
    state: {
        type: DataTypes.CHAR(2),
        allowNull: true
    },

    // Descrição pessoal do usuário.
    bio: {
        type: DataTypes.TEXT,
        allowNull: true
    }

}, {

    // Define o nome da tabela no PostgreSQL.
    tableName: "profiles",

    // Habilita o gerenciamento das datas.
    timestamps: true,

    // Utiliza snake_case nas colunas do banco.
    underscored: true
});

// Disponibiliza o Model para os demais módulos.
export default Profile;