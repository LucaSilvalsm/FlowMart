import { test } from "node:test";
import assert from "node:assert/strict";

import {
    hashPassword,
    verifyPassword
} from "../utils/PasswordUtils.js";

// Verifica se uma senha válida é autenticada corretamente.
test("Deve validar uma senha correta", async () => {

    const password = "SenhaDeTeste@2026";
    const hash = await hashPassword(password);

    const result = await verifyPassword(password, hash);

    assert.equal(result, true);
});

// Verifica se uma senha incorreta é rejeitada.
test("Deve rejeitar uma senha incorreta", async () => {

    const hash = await hashPassword("SenhaDeTeste@2026");

    const result = await verifyPassword("SenhaErrada", hash);

    assert.equal(result, false);
});