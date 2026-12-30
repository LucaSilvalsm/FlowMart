import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { hashPassword, verifyPassword } from "../../utils/PasswordUtils.js";

// Agrupa os testes relacionados ao gerenciamento de senhas.
describe("PasswordUtils", () => {
  test("Deve gerar um hash diferente da senha original", async () => {
    // Arrange
    const password = "SenhaDeTeste@2026";

    // Act
    const hash = await hashPassword(password);

    // Assert
    assert.notEqual(hash, password);
    assert.ok(hash.startsWith("$argon2id$"));
  });

  test("Deve validar uma senha correta", async () => {
    // Arrange
    const password = "SenhaDeTeste@2026";
    const hash = await hashPassword(password);

    // Act
    const result = await verifyPassword(password, hash);

    // Assert
    assert.equal(result, true);
  });

  test("Deve rejeitar uma senha incorreta", async () => {
    // Arrange
    const hash = await hashPassword("SenhaDeTeste@2026");

    // Act
    const result = await verifyPassword("SenhaErrada", hash);

    // Assert
    assert.equal(result, false);
  });

  test("Deve rejeitar uma senha vazia", async () => {
    await assert.rejects(() => hashPassword(""), {
      message: "Senha inválida.",
    });
  });

  test("Deve gerar hashes diferentes para senhas iguais", async () => {
    const password = "SenhaDeTeste@2026";

    const hashA = await hashPassword(password);
    const hashB = await hashPassword(password);

    assert.notEqual(hashA, hashB);
  });

  test("Deve rejeitar autenticação de uma conta sem senha", async () => {
    const result = await verifyPassword("SenhaDeTeste@2026", null);

    assert.equal(result, false);
  });
});
