import { UniqueConstraintError } from "sequelize";

import sequelize from "../../config/database.js";

import UserRepository from "./UserRepository.js";
import UserDocumentRepository from "./UserDocumentRepository.js";

import AppError from "../../utils/AppError.js";

import {
  normalizeDocument,
  validateDocument,
  generateDocumentFingerprint,
  getDocumentLast4,
  maskDocument,
} from "../../utils/DocumentUtils.js";

export default class UserDocumentService {
  constructor({ hmacKey = process.env.DOCUMENT_HMAC_KEY } = {}) {
    // Inicializa os Repositories utilizados pelo Service.
    this.userRepository = new UserRepository();
    this.userDocumentRepository = new UserDocumentRepository();

    // Define a chave utilizada para geração dos fingerprints.
    this.hmacKey = hmacKey;
  }

  // Realiza o cadastro do documento fiscal do usuário.
  async registerDocument(userId, documentData) {
    // Valida o identificador do usuário.
    this.validateUserId(userId);

    // Valida os dados recebidos.
    if (
      !documentData ||
      typeof documentData !== "object" ||
      Array.isArray(documentData)
    ) {
      throw new AppError(
        "Dados do documento inválidos.",
        400,
        "INVALID_DOCUMENT_DATA",
      );
    }

    // Extrai somente os campos permitidos.
    const { personType, documentType, documentNumber } = documentData;

    // Define os tipos de pessoa permitidos.
    const allowedPersonTypes = ["PF", "PJ"];

    if (!allowedPersonTypes.includes(personType)) {
      throw new AppError(
        "Tipo de pessoa inválido.",
        400,
        "INVALID_PERSON_TYPE",
      );
    }

    // Define os tipos de documento permitidos.
    const allowedDocumentTypes = ["CPF", "CNPJ"];

    if (!allowedDocumentTypes.includes(documentType)) {
      throw new AppError(
        "Tipo de documento inválido.",
        400,
        "INVALID_DOCUMENT_TYPE",
      );
    }

    // Garante a compatibilidade entre o tipo de pessoa
    // e o documento informado.
    if (
      (personType === "PF" && documentType !== "CPF") ||
      (personType === "PJ" && documentType !== "CNPJ")
    ) {
      throw new AppError(
        "O documento informado é incompatível com o tipo de pessoa.",
        400,
        "DOCUMENT_TYPE_MISMATCH",
      );
    }

    // Normaliza o documento recebido.
    const normalizedDocument = normalizeDocument(documentType, documentNumber);

    // Valida o formato e os dígitos verificadores.
    if (
      !normalizedDocument ||
      !validateDocument(documentType, normalizedDocument)
    ) {
      throw new AppError(
        "Informe um documento válido.",
        400,
        "INVALID_DOCUMENT",
      );
    }

    // Gera o fingerprint utilizando HMAC-SHA256.
    const documentFingerprint = generateDocumentFingerprint(
      documentType,
      normalizedDocument,
      this.hmacKey,
    );

    // Extrai os quatro últimos caracteres do documento.
    const documentLast4 = getDocumentLast4(documentType, normalizedDocument);

    try {
      // Inicia a transação responsável pelo cadastro.
      return await sequelize.transaction(async (transaction) => {
        // Verifica a situação e a role do usuário.
        await this.validateUserEligibility(userId, { transaction });

        // Verifica se o usuário já possui um documento.
        const userDocument =
          await this.userDocumentRepository.findDocumentByUserId(userId, {
            transaction,
          });

        if (userDocument) {
          throw new AppError(
            "Este usuário já possui um documento cadastrado.",
            409,
            "USER_DOCUMENT_ALREADY_EXISTS",
          );
        }

        // Verifica se o documento já está associado a outra conta.
        const existingDocument =
          await this.userDocumentRepository.findDocumentByFingerprint(
            documentType,
            documentFingerprint,
            { transaction },
          );

        if (existingDocument) {
          throw new AppError(
            "Este documento já está cadastrado.",
            409,
            "DOCUMENT_ALREADY_EXISTS",
          );
        }

        // Persiste somente os dados autorizados.
        const document = await this.userDocumentRepository.createDocument(
          {
            userId,
            personType,
            documentType,
            documentFingerprint,
            documentLast4,
          },
          { transaction },
        );

        // Retorna somente informações autorizadas.
        return this.formatDocumentResponse(document);
      });
    } catch (error) {
      // Trata violações de unicidade provocadas,
      // por exemplo, por requisições simultâneas.
      if (error instanceof UniqueConstraintError) {
        const constraint =
          error.parent?.constraint ?? error.original?.constraint;

        // Impede que o usuário possua dois documentos.
        if (constraint === "uq_user_documents_user_id") {
          throw new AppError(
            "Este usuário já possui um documento cadastrado.",
            409,
            "USER_DOCUMENT_ALREADY_EXISTS",
          );
        }

        // Impede que o documento seja vinculado
        // a mais de uma conta.
        if (constraint === "uq_user_documents_document") {
          throw new AppError(
            "Este documento já está cadastrado.",
            409,
            "DOCUMENT_ALREADY_EXISTS",
          );
        }
      }

      // Propaga os demais erros para a camada responsável.
      throw error;
    }
  }

  // Consulta o documento cadastrado pelo usuário.
  async getDocument(userId) {
    // Valida o identificador recebido.
    this.validateUserId(userId);

    // Verifica se o usuário está autorizado.
    await this.validateUserEligibility(userId);

    // Busca o documento associado à conta.
    const document =
      await this.userDocumentRepository.findDocumentByUserId(userId);

    // Impede a consulta de um documento inexistente.
    if (!document) {
      throw new AppError(
        "Nenhum documento cadastrado.",
        404,
        "DOCUMENT_NOT_FOUND",
      );
    }

    // Retorna somente os dados permitidos.
    return this.formatDocumentResponse(document);
  }

  // Valida o identificador UUID do usuário.
  validateUserId(userId) {
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (typeof userId !== "string" || !uuidPattern.test(userId)) {
      throw new AppError(
        "Identificador de usuário inválido.",
        400,
        "INVALID_USER_ID",
      );
    }
  }

  // Verifica se o usuário pode realizar operações
  // relacionadas à identificação cadastral.
  async validateUserEligibility(userId, { transaction } = {}) {
    const user = await this.userRepository.findUserById(userId, {
      transaction,
    });

    // Verifica se o usuário existe.
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
    }

    // Restringe operações a contas ativas.
    if (user.status !== "ACTIVE") {
      throw new AppError("A conta não está ativa.", 403, "ACCOUNT_NOT_ACTIVE");
    }

    // Garante que o endereço de e-mail foi confirmado.
    if (!user.emailVerifiedAt) {
      throw new AppError(
        "Confirme seu endereço de e-mail.",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }

    // Permite somente os papéis comerciais da plataforma.
    const allowedRoles = ["CONTRATANTE", "FREELANCER"];

    if (!allowedRoles.includes(user.role)) {
      throw new AppError(
        "O usuário não possui permissão para esta operação.",
        403,
        "FORBIDDEN_ROLE",
      );
    }

    return user;
  }

  // Formata os dados que podem ser retornados ao cliente.
  formatDocumentResponse(document) {
    return {
      id: document.id,
      userId: document.userId,
      personType: document.personType,
      documentType: document.documentType,

      // Retorna somente a representação mascarada.
      maskedDocument: maskDocument(
        document.documentType,
        document.documentLast4,
      ),

      verifiedAt: document.verifiedAt,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
