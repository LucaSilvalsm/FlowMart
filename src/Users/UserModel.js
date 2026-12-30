import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";
// Define o Model responsável pela entidade de usuários.
const User = sequelize.define("User", {

    // Identificador único do usuário.
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
    },

    // Define o papel de acesso do usuário na plataforma.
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
        unique: true,

        // Normaliza o e-mail antes de armazenar.
        set(value) {
            this.setDataValue(
                "email",
                typeof value === "string"
                    ? value.trim().toLowerCase()
                    : value
            );
        },

        // Valida o formato do e-mail.
        validate: {
            isEmail: {
                msg: "Informe um endereço de e-mail válido."
            }
        }
    },

    // Armazena o hash da senha do usuário.
    passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "password_hash"
    },

    // Define a situação atual da conta.
    status: {
        type: DataTypes.ENUM(
            "PENDING",
            "ACTIVE",
            "BLOCKED"
        ),
        allowNull: false,
        defaultValue: "PENDING"
    },

    // Registra a confirmação do endereço de e-mail.
    emailVerifiedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "email_verified_at"
    },

    // Registra a data do último login.
    lastLoginAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "last_login_at"
    }

}, {

    // Define o nome da tabela no PostgreSQL.
    tableName: "users",

    // Habilita o gerenciamento das datas de criação e atualização.
    timestamps: true,

    // Utiliza o padrão snake_case nas colunas do banco.
    underscored: true,

    // Impede que o hash da senha seja retornado
    // nas consultas convencionais do Model.
    defaultScope: {
        attributes: {
            exclude: ["passwordHash"]
        }
    }

});

// Disponibiliza o Model para os demais módulos da aplicação.
export default User;