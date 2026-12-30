import { DataTypes } from "sequelize";
import sequelize from "../../config/database.js";

// Define o Model responsável pela identificação fiscal dos usuários.
const UserDocument = sequelize.define(
  "UserDocument",
  {
    // Identificador único do documento.
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },

    // Identifica o usuário proprietário do documento.
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: "uq_user_documents_user_id",
      field: "user_id",

      references: {
        model: "users",
        key: "id",
      },

      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },

    // Define se o usuário é pessoa física ou jurídica.
    personType: {
      type: DataTypes.STRING(2),
      allowNull: false,
      field: "person_type",

      validate: {
        isIn: {
          args: [["PF", "PJ"]],
          msg: "Tipo de pessoa inválido.",
        },
      },
    },

    // Define o tipo de documento cadastrado.
    documentType: {
      type: DataTypes.STRING(4),
      allowNull: false,
      field: "document_type",
      unique: "uq_user_documents_document",

      validate: {
        isIn: {
          args: [["CPF", "CNPJ"]],
          msg: "Tipo de documento inválido.",
        },
      },
    },

    // Armazena o identificador criptográfico HMAC-SHA256.
    // O número original do documento não é armazenado.
    documentFingerprint: {
      type: DataTypes.STRING(64),
      allowNull: false,
      field: "document_fingerprint",
      unique: "uq_user_documents_document",

      validate: {
        is: {
          args: /^[0-9a-f]{64}$/,
          msg: "Fingerprint do documento inválido.",
        },
      },
    },

    // Armazena os quatro últimos caracteres do documento
    // para permitir sua apresentação de forma mascarada.
    documentLast4: {
      type: DataTypes.STRING(4),
      allowNull: false,
      field: "document_last4",

      validate: {
        len: {
          args: [4, 4],
          msg: "O sufixo do documento deve possuir quatro caracteres.",
        },
      },
    },

    // Registra a data de comprovação da titularidade do documento.
    verifiedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "verified_at",
    },
  },
  {
    // Define o nome da tabela no PostgreSQL.
    tableName: "user_documents",

    // Habilita as colunas created_at e updated_at.
    timestamps: true,

    // Utiliza snake_case nas colunas do banco de dados.
    underscored: true,

    // Impede que o fingerprint seja retornado
    // nas consultas convencionais do Model.
    defaultScope: {
      attributes: {
        exclude: ["documentFingerprint"],
      },
    },
  },
);

// Disponibiliza o Model para os demais módulos.
export default UserDocument;
