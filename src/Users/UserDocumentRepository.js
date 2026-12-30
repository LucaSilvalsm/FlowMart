import UserDocument from "./UserDocumentModel.js";

export default class UserDocumentRepository {
  // Cria um novo registro de identificação fiscal.
  async createDocument(documentData, { transaction } = {}) {
    // Extrai somente os campos permitidos no cadastro.
    const {
      userId,
      personType,
      documentType,
      documentFingerprint,
      documentLast4,
    } = documentData;

    // Persiste o documento no banco de dados.
    return UserDocument.create(
      {
        userId,
        personType,
        documentType,
        documentFingerprint,
        documentLast4,

        // A titularidade ainda não foi comprovada.
        verifiedAt: null,
      },
      {
        transaction,
        logging: false,
      },
    );
  }

  // Busca um documento pelo seu identificador único.
  async findDocumentById(id, { transaction } = {}) {
    return UserDocument.findByPk(id, {
      transaction,
      logging: false,
    });
  }

  // Busca o documento associado a um usuário.
  async findDocumentByUserId(userId, { transaction } = {}) {
    return UserDocument.findOne({
      where: {
        userId,
      },

      transaction,
      logging: false,
    });
  }

  // Busca um documento pelo tipo e pelo identificador criptográfico.
  // Permite verificar se o documento já está vinculado a outra conta.
  async findDocumentByFingerprint(
    documentType,
    documentFingerprint,
    { transaction } = {},
  ) {
    return UserDocument.findOne({
      where: {
        documentType,
        documentFingerprint,
      },

      // Retorna somente os atributos necessários
      // para verificar a existência do documento.
      attributes: ["id", "userId"],

      transaction,
      logging: false,
    });
  }
}
