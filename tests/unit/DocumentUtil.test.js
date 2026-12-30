import * as DocumentUtils from "../../utils/DocumentUtils.js";

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Define uma chave HMAC exclusiva para testes automatizados.
// Nunca utilizar essa chave no ambiente de produção.
const TEST_HMAC_KEY = "a".repeat(64);

// ======================================================
// TESTES DE NORMALIZAÇÃO DE DOCUMENTOS
// ======================================================

describe("Normalização de documentos", () => {
  test("DOC-001 - Deve normalizar um CPF com máscara", () => {
    const result = DocumentUtils.normalizeDocument("CPF", "123.456.789-09");

    assert.equal(result, "12345678909");
  });

  test("DOC-002 - Deve normalizar um CPF sem máscara", () => {
    const result = DocumentUtils.normalizeDocument("CPF", "12345678909");

    assert.equal(result, "12345678909");
  });

  test("DOC-003 - Deve normalizar um CNPJ com máscara", () => {
    const result = DocumentUtils.normalizeDocument(
      "CNPJ",
      "12.345.678/0001-95",
    );

    assert.equal(result, "12345678000195");
  });

  test("DOC-004 - Deve normalizar um CNPJ sem máscara", () => {
    const result = DocumentUtils.normalizeDocument("CNPJ", "12345678000195");

    assert.equal(result, "12345678000195");
  });

  test("DOC-005 - Deve normalizar um CNPJ alfanumérico", () => {
    const result = DocumentUtils.normalizeDocument(
      "CNPJ",
      "12.abc.345/01de-35",
    );

    assert.equal(result, "12ABC34501DE35");
  });

  test("DOC-006 - Deve rejeitar um documento incompleto", () => {
    const result = DocumentUtils.normalizeDocument("CPF", "123.456");

    assert.equal(result, null);
  });

  test("DOC-007 - Deve rejeitar um documento vazio", () => {
    const result = DocumentUtils.normalizeDocument("CPF", "");

    assert.equal(result, null);
  });

  test("DOC-008 - Deve rejeitar um documento que não seja string", () => {
    const result = DocumentUtils.normalizeDocument("CPF", 12345678909);

    assert.equal(result, null);
  });

  test("DOC-009 - Deve rejeitar caracteres não permitidos", () => {
    const result = DocumentUtils.normalizeDocument("CPF", "123A45678909");

    assert.equal(result, null);
  });

  test("DOC-010 - Deve rejeitar um tipo de documento desconhecido", () => {
    const result = DocumentUtils.normalizeDocument("RG", "123456789");

    assert.equal(result, null);
  });
});

// ======================================================
// TESTES DE VALIDAÇÃO DE CPF
// ======================================================

describe("Validação de CPF", () => {
  test("DOC-011 - Deve validar um CPF correto", () => {
    const result = DocumentUtils.validateCPF("123.456.789-09");

    assert.equal(result, true);
  });

  test("DOC-012 - Deve rejeitar um CPF com dígitos inválidos", () => {
    const result = DocumentUtils.validateCPF("123.456.789-00");

    assert.equal(result, false);
  });

  test("DOC-013 - Deve rejeitar um CPF com números repetidos", () => {
    const result = DocumentUtils.validateCPF("111.111.111-11");

    assert.equal(result, false);
  });

  test("DOC-014 - Deve rejeitar um CPF incompleto", () => {
    const result = DocumentUtils.validateCPF("123.456");

    assert.equal(result, false);
  });
});

// ======================================================
// TESTES DE VALIDAÇÃO DE CNPJ
// ======================================================

describe("Validação de CNPJ", () => {
  test("DOC-015 - Deve validar um CNPJ numérico correto", () => {
    const result = DocumentUtils.validateCNPJ("12.345.678/0001-95");

    assert.equal(result, true);
  });

  test("DOC-016 - Deve rejeitar um CNPJ com dígitos inválidos", () => {
    const result = DocumentUtils.validateCNPJ("12.345.678/0001-00");

    assert.equal(result, false);
  });

  test("DOC-017 - Deve validar um CNPJ alfanumérico", () => {
    const result = DocumentUtils.validateCNPJ("12.ABC.345/01DE-35");

    assert.equal(result, true);
  });

  test("DOC-018 - Deve rejeitar um CNPJ alfanumérico inválido", () => {
    const result = DocumentUtils.validateCNPJ("12.ABC.345/01DE-00");

    assert.equal(result, false);
  });

  test("DOC-019 - Deve rejeitar letras nos dígitos verificadores", () => {
    const result = DocumentUtils.validateCNPJ("12.ABC.345/01DE-AB");

    assert.equal(result, false);
  });

  test("DOC-020 - Deve rejeitar um CNPJ com números repetidos", () => {
    const result = DocumentUtils.validateCNPJ("00.000.000/0000-00");

    assert.equal(result, false);
  });
});

// ======================================================
// TESTES DE VALIDAÇÃO GENÉRICA DE DOCUMENTOS
// ======================================================

describe("Validação genérica de documentos", () => {
  test("DOC-021 - Deve selecionar o validador de CPF", () => {
    const result = DocumentUtils.validateDocument("CPF", "123.456.789-09");

    assert.equal(result, true);
  });

  test("DOC-022 - Deve selecionar o validador de CNPJ", () => {
    const result = DocumentUtils.validateDocument("CNPJ", "12.345.678/0001-95");

    assert.equal(result, true);
  });

  test("DOC-023 - Deve rejeitar um tipo de documento desconhecido", () => {
    const result = DocumentUtils.validateDocument("RG", "123456789");

    assert.equal(result, false);
  });
});

// ======================================================
// TESTES DE GERAÇÃO DE FINGERPRINT HMAC-SHA256
// ======================================================

describe("Fingerprint de documentos", () => {
  test("DOC-024 - Deve gerar um fingerprint hexadecimal de 64 caracteres", () => {
    const fingerprint = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "123.456.789-09",
      TEST_HMAC_KEY,
    );

    assert.match(fingerprint, /^[0-9a-f]{64}$/);
  });

  test("DOC-025 - Deve gerar fingerprints iguais para o mesmo documento", () => {
    const first = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "123.456.789-09",
      TEST_HMAC_KEY,
    );

    const second = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "12345678909",
      TEST_HMAC_KEY,
    );

    assert.equal(first, second);
  });

  test("DOC-026 - Deve gerar fingerprints diferentes para documentos distintos", () => {
    const first = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "123.456.789-09",
      TEST_HMAC_KEY,
    );

    const second = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "529.982.247-25",
      TEST_HMAC_KEY,
    );

    assert.notEqual(first, second);
  });

  test("DOC-027 - Deve gerar fingerprints diferentes para chaves distintas", () => {
    const first = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "123.456.789-09",
      TEST_HMAC_KEY,
    );

    const second = DocumentUtils.generateDocumentFingerprint(
      "CPF",
      "123.456.789-09",
      "b".repeat(64),
    );

    assert.notEqual(first, second);
  });

  test("DOC-028 - Deve rejeitar uma chave HMAC inválida", () => {
    assert.throws(() => {
      DocumentUtils.generateDocumentFingerprint(
        "CPF",
        "123.456.789-09",
        "chave-invalida",
      );
    }, /Chave HMAC inválida/);
  });

  test("DOC-029 - Deve rejeitar a geração de fingerprint para documento inválido", () => {
    assert.throws(() => {
      DocumentUtils.generateDocumentFingerprint(
        "CPF",
        "123.456.789-00",
        TEST_HMAC_KEY,
      );
    }, TypeError);
  });

  test("DOC-030 - Deve normalizar o CNPJ antes de gerar o fingerprint", () => {
    const first = DocumentUtils.generateDocumentFingerprint(
      "CNPJ",
      "12.abc.345/01de-35",
      TEST_HMAC_KEY,
    );

    const second = DocumentUtils.generateDocumentFingerprint(
      "CNPJ",
      "12ABC34501DE35",
      TEST_HMAC_KEY,
    );

    assert.equal(first, second);
  });
});

// ======================================================
// TESTES DE EXTRAÇÃO E MASCARAMENTO DE DOCUMENTOS
// ======================================================

describe("Mascaramento de documentos", () => {
  test("DOC-031 - Deve retornar os quatro últimos dígitos do CPF", () => {
    const result = DocumentUtils.getDocumentLast4("CPF", "123.456.789-09");

    assert.equal(result, "8909");
  });

  test("DOC-032 - Deve retornar os quatro últimos caracteres do CNPJ", () => {
    const result = DocumentUtils.getDocumentLast4("CNPJ", "12.ABC.345/01DE-35");

    assert.equal(result, "DE35");
  });

  test("DOC-033 - Deve mascarar um CPF", () => {
    const result = DocumentUtils.maskDocument("CPF", "8909");

    assert.equal(result, "*******8909");
  });

  test("DOC-034 - Deve mascarar um CNPJ alfanumérico", () => {
    const result = DocumentUtils.maskDocument("CNPJ", "DE35");

    assert.equal(result, "**********DE35");
  });

  test("DOC-035 - Deve rejeitar um sufixo inválido", () => {
    const result = DocumentUtils.maskDocument("CPF", "ABCD");

    assert.equal(result, null);
  });

  test("DOC-036 - Deve impedir a extração do sufixo de um documento inválido", () => {
    assert.throws(() => {
      DocumentUtils.getDocumentLast4("CPF", "123.456.789-00");
    }, TypeError);
  });
});
