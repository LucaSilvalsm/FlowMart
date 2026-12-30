import { describe, test, before, after, afterEach } from "node:test";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Op, QueryTypes } from "sequelize";

// Impede a execução dos testes fora do ambiente de testes.
if (
  process.env.NODE_ENV !== "test" ||
  process.env.DB_NAME !== "flowmark_test"
) {
  throw new Error(
    "Os testes de integração devem utilizar o banco flowmark_test.",
  );
}

// Importa os módulos somente após validar o ambiente.
const { default: sequelize } = await import("../../config/database.js");

const { User, UserDocument } = await import("../../database/associations.js");

const { default: UserDocumentService } =
  await import("../../src/Users/UserDocumentService.js");

// Define uma chave HMAC exclusiva para os testes.
const TEST_HMAC_KEY = "a".repeat(64);

// Inicializa o Service com a chave de testes.
const userDocumentService = new UserDocumentService({
  hmacKey: TEST_HMAC_KEY,
});

// Armazena os identificadores dos usuários criados durante os testes.
const createdUserIds = [];

// Executado antes do início dos testes.
before(async () => {
  // Verifica a conexão com o PostgreSQL.
  await sequelize.authenticate();

  // Confirma o banco efetivamente conectado.
  const [database] = await sequelize.query(
    "SELECT current_database() AS name",
    {
      type: QueryTypes.SELECT,
    },
  );

  // Impede alterações acidentais no banco de desenvolvimento.
  assert.equal(database.name, "flowmark_test");
});

// Cria um usuário exclusivamente para os cenários de teste.
async function createTestUser({ role = "FREELANCER", status = "ACTIVE" } = {}) {
  const user = await User.create({
    email: `document-test-${randomUUID()}@flowmark.test`,

    role,

    status,

    // A senha não é necessária para testar o Service de documentos.
    passwordHash: null,

    // Simula a confirmação do e-mail para contas ativas.
    emailVerifiedAt: status === "ACTIVE" ? new Date() : null,
  });

  // Registra o identificador para limpeza posterior.
  createdUserIds.push(user.id);

  return user;
}

// Define um CPF matematicamente válido para os testes.
const validCPF = {
  personType: "PF",
  documentType: "CPF",
  documentNumber: "123.456.789-09",
};

// Define um CNPJ numérico válido para os testes.
const validCNPJ = {
  personType: "PJ",
  documentType: "CNPJ",
  documentNumber: "12.345.678/0001-95",
};

// Define um CNPJ alfanumérico válido para os testes.
const validAlphanumericCNPJ = {
  personType: "PJ",
  documentType: "CNPJ",
  documentNumber: "12.ABC.345/01DE-35",
};

// Remove somente os registros criados pelo teste.
afterEach(async () => {
  if (createdUserIds.length === 0) {
    return;
  }

  const ids = [...createdUserIds];

  await sequelize.transaction(async (transaction) => {
    // Remove primeiro os documentos devido ao ON DELETE RESTRICT.
    await UserDocument.destroy({
      where: {
        userId: {
          [Op.in]: ids,
        },
      },

      transaction,
      logging: false,
    });

    // Remove os usuários criados exclusivamente para os testes.
    await User.destroy({
      where: {
        id: {
          [Op.in]: ids,
        },
      },

      transaction,
      logging: false,
    });
  });

  // Limpa a lista após a remoção bem-sucedida.
  createdUserIds.length = 0;
});

// Encerra a conexão após concluir todos os testes.
after(async () => {
  await sequelize.close();
});

// ======================================================
// TESTES DE CADASTRO DE DOCUMENTOS
// ======================================================

describe("Cadastro de documentos", { concurrency: false }, () => {
  test("DOC-INT-001 - Deve cadastrar CPF de um freelancer", async () => {
    const user = await createTestUser();

    const result = await userDocumentService.registerDocument(
      user.id,
      validCPF,
    );

    assert.equal(result.userId, user.id);
    assert.equal(result.personType, "PF");
    assert.equal(result.documentType, "CPF");
    assert.equal(result.maskedDocument, "*******8909");
    assert.equal(result.verifiedAt, null);

    // Garante que dados privados não sejam retornados.
    assert.equal(Object.hasOwn(result, "documentNumber"), false);

    assert.equal(Object.hasOwn(result, "documentFingerprint"), false);

    // Confirma a persistência do documento no PostgreSQL.
    const document = await UserDocument.unscoped().findOne({
      where: {
        userId: user.id,
      },

      logging: false,
    });

    assert.ok(document);

    assert.match(document.documentFingerprint, /^[0-9a-f]{64}$/);

    assert.equal(document.documentLast4, "8909");
  });

  test("DOC-INT-002 - Deve cadastrar CNPJ de um contratante", async () => {
    const user = await createTestUser({
      role: "CONTRATANTE",
    });

    const result = await userDocumentService.registerDocument(
      user.id,
      validCNPJ,
    );

    assert.equal(result.personType, "PJ");
    assert.equal(result.documentType, "CNPJ");
    assert.equal(result.maskedDocument, "**********0195");
  });

  test("DOC-INT-003 - Deve cadastrar um CNPJ alfanumérico", async () => {
    const user = await createTestUser();

    const result = await userDocumentService.registerDocument(
      user.id,
      validAlphanumericCNPJ,
    );

    assert.equal(result.documentType, "CNPJ");
    assert.equal(result.maskedDocument, "**********DE35");
  });

  test("DOC-INT-004 - Deve rejeitar um CPF inválido", async () => {
    const user = await createTestUser();

    await assert.rejects(
      () =>
        userDocumentService.registerDocument(user.id, {
          ...validCPF,
          documentNumber: "123.456.789-00",
        }),

      {
        statusCode: 400,
        code: "INVALID_DOCUMENT",
      },
    );
  });

  test("DOC-INT-005 - Deve rejeitar um CNPJ inválido", async () => {
    const user = await createTestUser();

    await assert.rejects(
      () =>
        userDocumentService.registerDocument(user.id, {
          ...validCNPJ,
          documentNumber: "12.345.678/0001-00",
        }),

      {
        statusCode: 400,
        code: "INVALID_DOCUMENT",
      },
    );
  });

  test("DOC-INT-006 - Deve rejeitar pessoa física com CNPJ", async () => {
    const user = await createTestUser();

    await assert.rejects(
      () =>
        userDocumentService.registerDocument(user.id, {
          ...validCNPJ,
          personType: "PF",
        }),

      {
        statusCode: 400,
        code: "DOCUMENT_TYPE_MISMATCH",
      },
    );
  });

  test("DOC-INT-007 - Deve rejeitar pessoa jurídica com CPF", async () => {
    const user = await createTestUser();

    await assert.rejects(
      () =>
        userDocumentService.registerDocument(user.id, {
          ...validCPF,
          personType: "PJ",
        }),

      {
        statusCode: 400,
        code: "DOCUMENT_TYPE_MISMATCH",
      },
    );
  });
});

// ======================================================
// TESTES DE UNICIDADE DOS DOCUMENTOS
// ======================================================

describe("Unicidade de documentos", { concurrency: false }, () => {
  test("DOC-INT-008 - Deve impedir documento duplicado entre roles", async () => {
    const freelancer = await createTestUser({
      role: "FREELANCER",
    });

    const contratante = await createTestUser({
      role: "CONTRATANTE",
    });

    // Cadastra o documento na primeira conta.
    await userDocumentService.registerDocument(freelancer.id, validCPF);

    // Tenta cadastrar o mesmo documento sem máscara
    // em uma conta com outra role.
    await assert.rejects(
      () =>
        userDocumentService.registerDocument(contratante.id, {
          ...validCPF,
          documentNumber: "12345678909",
        }),

      {
        statusCode: 409,
        code: "DOCUMENT_ALREADY_EXISTS",
      },
    );
  });

  test("DOC-INT-009 - Deve impedir dois documentos na mesma conta", async () => {
    const user = await createTestUser();

    // Cadastra o primeiro documento.
    await userDocumentService.registerDocument(user.id, validCPF);

    // Tenta cadastrar um segundo documento.
    await assert.rejects(
      () => userDocumentService.registerDocument(user.id, validCNPJ),

      {
        statusCode: 409,
        code: "USER_DOCUMENT_ALREADY_EXISTS",
      },
    );
  });
});

// ======================================================
// TESTES DE AUTORIZAÇÃO PARA CADASTRO
// ======================================================

describe(
  "Autorização de identificação cadastral",
  { concurrency: false },
  () => {
    test("DOC-INT-010 - Deve impedir cadastro em conta pendente", async () => {
      const user = await createTestUser({
        status: "PENDING",
      });

      await assert.rejects(
        () => userDocumentService.registerDocument(user.id, validCPF),

        {
          statusCode: 403,
          code: "ACCOUNT_NOT_ACTIVE",
        },
      );
    });

    test("DOC-INT-011 - Deve impedir cadastro em conta bloqueada", async () => {
      const user = await createTestUser({
        status: "BLOCKED",
      });

      await assert.rejects(
        () => userDocumentService.registerDocument(user.id, validCPF),

        {
          statusCode: 403,
          code: "ACCOUNT_NOT_ACTIVE",
        },
      );
    });

    test("DOC-INT-012 - Deve impedir cadastro fiscal de um ADMIN", async () => {
      const user = await createTestUser({
        role: "ADMIN",
      });

      await assert.rejects(
        () => userDocumentService.registerDocument(user.id, validCPF),

        {
          statusCode: 403,
          code: "FORBIDDEN_ROLE",
        },
      );
    });
  },
);

// ======================================================
// TESTES DE CONSULTA DE DOCUMENTOS
// ======================================================

describe("Consulta de documentos", { concurrency: false }, () => {
  test("DOC-INT-013 - Deve consultar um documento cadastrado", async () => {
    const user = await createTestUser();

    const createdDocument = await userDocumentService.registerDocument(
      user.id,
      validCPF,
    );

    const result = await userDocumentService.getDocument(user.id);

    assert.equal(result.id, createdDocument.id);
    assert.equal(result.userId, user.id);
    assert.equal(result.maskedDocument, "*******8909");

    // Verifica que o fingerprint não é exposto.
    assert.equal(Object.hasOwn(result, "documentFingerprint"), false);
  });

  test("DOC-INT-014 - Deve rejeitar consulta de documento inexistente", async () => {
    const user = await createTestUser();

    await assert.rejects(
      () => userDocumentService.getDocument(user.id),

      {
        statusCode: 404,
        code: "DOCUMENT_NOT_FOUND",
      },
    );
  });
});

// ======================================================
// TESTES DE CONCORRÊNCIA
// ======================================================

describe(
  "Concorrência no cadastro de documentos",
  { concurrency: false },
  () => {
    test("DOC-INT-015 - Deve impedir cadastro simultâneo do mesmo documento", async () => {
      const freelancer = await createTestUser({
        role: "FREELANCER",
      });

      const contratante = await createTestUser({
        role: "CONTRATANTE",
      });

      // Executa duas tentativas simultâneas de cadastro.
      const results = await Promise.allSettled([
        userDocumentService.registerDocument(freelancer.id, validCPF),

        userDocumentService.registerDocument(contratante.id, validCPF),
      ]);

      // Separa as operações aprovadas e recusadas.
      const fulfilled = results.filter(
        (result) => result.status === "fulfilled",
      );

      const rejected = results.filter((result) => result.status === "rejected");

      // Garante que somente uma operação foi realizada.
      assert.equal(fulfilled.length, 1);
      assert.equal(rejected.length, 1);

      assert.equal(rejected[0].reason.code, "DOCUMENT_ALREADY_EXISTS");

      assert.equal(rejected[0].reason.statusCode, 409);

      // Confirma que somente um documento foi persistido.
      const count = await UserDocument.count({
        where: {
          userId: {
            [Op.in]: [freelancer.id, contratante.id],
          },
        },

        logging: false,
      });

      assert.equal(count, 1);
    });

    test("DOC-INT-016 - Deve impedir dois documentos simultâneos na mesma conta", async () => {
      const user = await createTestUser();

      // Executa dois cadastros simultâneos para o mesmo usuário.
      const results = await Promise.allSettled([
        userDocumentService.registerDocument(user.id, validCPF),

        userDocumentService.registerDocument(user.id, validCNPJ),
      ]);

      const fulfilled = results.filter(
        (result) => result.status === "fulfilled",
      );

      const rejected = results.filter((result) => result.status === "rejected");

      assert.equal(fulfilled.length, 1);
      assert.equal(rejected.length, 1);

      assert.equal(rejected[0].reason.code, "USER_DOCUMENT_ALREADY_EXISTS");

      assert.equal(rejected[0].reason.statusCode, 409);

      // Confirma que existe somente um documento na conta.
      const count = await UserDocument.count({
        where: {
          userId: user.id,
        },

        logging: false,
      });

      assert.equal(count, 1);
    });
  },
);
