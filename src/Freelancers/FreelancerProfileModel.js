import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";

// Define o Model responsável pelos perfis profissionais.
const FreelancerProfile = sequelize.define("FreelancerProfile", {

    // Identificador único do perfil profissional.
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

    // Título profissional do freelancer.
    professionalTitle: {
        type: DataTypes.STRING(150),
        allowNull: true,
        field: "professional_title"
    },

    // Descrição da experiência profissional.
    professionalBio: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "professional_bio"
    },

    // Endereço do site pessoal ou profissional.
    website: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    // Endereço do perfil no LinkedIn.
    linkedinUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "linkedin_url"
    },

    // Endereço do perfil no GitHub.
    githubUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "github_url"
    },

    // Preferência de recebimento de alertas via WhatsApp.
    whatsappAlertEnabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "whatsapp_alert_enabled"
    },

    // Define a visibilidade do perfil profissional.
    profileVisibility: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "profile_visibility"
    }

}, {

    // Define o nome da tabela no PostgreSQL.
    tableName: "freelancer_profiles",

    // Habilita o gerenciamento das datas.
    timestamps: true,

    // Utiliza snake_case nas colunas do banco.
    underscored: true
});

// Disponibiliza o Model para os demais módulos.
export default FreelancerProfile;