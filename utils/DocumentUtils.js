import { createHmac } from "node:crypto";

// Normaliza o documento, aceitando o formato com ou sem máscara.
export function normalizeDocument(documentType, documentNumber) {

    // Impede o recebimento de valores que não sejam strings.
    if (typeof documentNumber !== "string") {
        return null;
    }

    const value = documentNumber.trim();

    // Valida e normaliza o formato do CPF.
    if (documentType === "CPF") {

        const validFormat =
            /^[0-9]{11}$/.test(value) ||
            /^[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}$/.test(value);

        if (!validFormat) {
            return null;
        }

        return value.replace(/[.-]/g, "");
    }

    // Valida e normaliza o formato do CNPJ.
    // Aceita tanto o padrão numérico quanto o alfanumérico.
    if (documentType === "CNPJ") {

        const validFormat =
            /^[A-Za-z0-9]{12}[0-9]{2}$/.test(value) ||
            /^[A-Za-z0-9]{2}\.[A-Za-z0-9]{3}\.[A-Za-z0-9]{3}\/[A-Za-z0-9]{4}-[0-9]{2}$/.test(value);

        if (!validFormat) {
            return null;
        }

        return value
            .replace(/[./-]/g, "")
            .toUpperCase();
    }

    // Rejeita tipos de documentos não suportados.
    return null;
}

// Valida os dígitos verificadores do CPF.
export function validateCPF(documentNumber) {

    const cpf = normalizeDocument("CPF", documentNumber);

    if (!cpf) {
        return false;
    }

    // Rejeita CPFs compostos por dígitos repetidos.
    if (/^([0-9])\1{10}$/.test(cpf)) {
        return false;
    }

    // Calcula um dígito verificador do CPF.
    function calculateDigit(base) {

        let sum = 0;

        for (let i = 0; i < base.length; i++) {
            sum += Number(base[i]) * (base.length + 1 - i);
        }

        const remainder = sum % 11;

        return remainder < 2 ? 0 : 11 - remainder;
    }

    // Calcula o primeiro dígito verificador.
    const firstDigit = calculateDigit(
        cpf.slice(0, 9)
    );

    // Calcula o segundo dígito verificador.
    const secondDigit = calculateDigit(
        cpf.slice(0, 9) + firstDigit
    );

    // Compara os dígitos calculados com os informados.
    return cpf.slice(-2) === `${firstDigit}${secondDigit}`;
}

// Valida CNPJs numéricos e alfanuméricos.
export function validateCNPJ(documentNumber) {

    const cnpj = normalizeDocument("CNPJ", documentNumber);

    if (!cnpj) {
        return false;
    }

    // Rejeita sequências numéricas totalmente repetidas.
    if (/^([0-9])\1{13}$/.test(cnpj)) {
        return false;
    }

    // Calcula um dígito verificador utilizando módulo 11.
    function calculateDigit(base, weights) {

        let sum = 0;

        for (let i = 0; i < base.length; i++) {

            // Converte o caractere conforme o padrão
            // do CNPJ alfanumérico da Receita Federal.
            const value = base.charCodeAt(i) - 48;

            sum += value * weights[i];
        }

        const remainder = sum % 11;

        return remainder < 2 ? 0 : 11 - remainder;
    }

    // Pesos utilizados no cálculo do primeiro dígito.
    const firstWeights = [
        5, 4, 3, 2, 9, 8,
        7, 6, 5, 4, 3, 2
    ];

    // Pesos utilizados no cálculo do segundo dígito.
    const secondWeights = [
        6, 5, 4, 3, 2, 9, 8,
        7, 6, 5, 4, 3, 2
    ];

    const base = cnpj.slice(0, 12);

    const firstDigit = calculateDigit(
        base,
        firstWeights
    );

    const secondDigit = calculateDigit(
        base + firstDigit,
        secondWeights
    );

    return cnpj.slice(-2) === `${firstDigit}${secondDigit}`;
}

// Seleciona o método de validação conforme o tipo do documento.
export function validateDocument(documentType, documentNumber) {

    if (documentType === "CPF") {
        return validateCPF(documentNumber);
    }

    if (documentType === "CNPJ") {
        return validateCNPJ(documentNumber);
    }

    return false;
}

// Gera um identificador criptográfico para garantir
// a unicidade do documento sem armazenar seu número original.
export function generateDocumentFingerprint(
    documentType,
    documentNumber,
    secretKey
) {

    const normalizedDocument = normalizeDocument(
        documentType,
        documentNumber
    );

    // Impede a geração de fingerprints para documentos inválidos.
    if (!validateDocument(documentType, normalizedDocument)) {
        throw new TypeError("Documento inválido.");
    }

    // Garante uma chave de 32 bytes representada em hexadecimal.
    if (
        typeof secretKey !== "string" ||
        !/^[0-9a-fA-F]{64}$/.test(secretKey)
    ) {
        throw new Error("Chave HMAC inválida ou não configurada.");
    }

    // Inclui o tipo na entrada para separar CPF e CNPJ.
    return createHmac(
        "sha256",
        Buffer.from(secretKey, "hex")
    )
        .update(`${documentType}:${normalizedDocument}`, "utf8")
        .digest("hex");
}

// Retorna somente os quatro últimos caracteres do documento.
export function getDocumentLast4(documentType, documentNumber) {

    const normalizedDocument = normalizeDocument(
        documentType,
        documentNumber
    );

    if (!validateDocument(documentType, normalizedDocument)) {
        throw new TypeError("Documento inválido.");
    }

    return normalizedDocument.slice(-4);
}

// Apresenta o documento mascarado utilizando apenas
// o sufixo armazenado no banco de dados.
export function maskDocument(documentType, documentLast4) {

    if (typeof documentLast4 !== "string") {
        return null;
    }

    if (
        documentType === "CPF" &&
        /^[0-9]{4}$/.test(documentLast4)
    ) {
        return `*******${documentLast4}`;
    }

    if (
        documentType === "CNPJ" &&
        /^[A-Z0-9]{2}[0-9]{2}$/.test(documentLast4)
    ) {
        return `**********${documentLast4}`;
    }

    return null;
}