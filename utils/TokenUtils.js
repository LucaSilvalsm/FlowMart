import "dotenv/config";

import { SignJWT, jwtVerify } from "jose";

import { randomBytes, randomUUID, createHash } from "node:crypto";

// ==========================================================
// CONFIGURAÇÕES DOS TOKENS
// ==========================================================

// Recupera a chave secreta utilizada para assinar os JWTs.
const secret = process.env.JWT_SECRET;

// Impede a utilização de uma chave ausente ou inválida.
if (!secret || !/^[A-Za-z0-9_-]+$/.test(secret)) {
  throw new Error("JWT_SECRET não configurado corretamente.");
}

// Converte a chave Base64URL em uma sequência de bytes.
const JWT_SECRET = Buffer.from(secret, "base64url");

// Garante que a chave possua pelo menos 256 bits.
if (JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET deve possuir pelo menos 32 bytes.");
}

// Recupera o emissor e o destinatário dos tokens.
const JWT_ISSUER = process.env.JWT_ISSUER;
const JWT_AUDIENCE = process.env.JWT_AUDIENCE;

if (!JWT_ISSUER || !JWT_AUDIENCE) {
  throw new Error("JWT_ISSUER e JWT_AUDIENCE devem ser configurados.");
}

// Recupera o tempo de expiração dos tokens.
const ACCESS_TOKEN_TTL = Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 900);

const REFRESH_TOKEN_TTL = Number(
  process.env.REFRESH_TOKEN_TTL_SECONDS || 604800,
);

// Valida os tempos de expiração configurados.
if (
  !Number.isSafeInteger(ACCESS_TOKEN_TTL) ||
  ACCESS_TOKEN_TTL <= 0 ||
  !Number.isSafeInteger(REFRESH_TOKEN_TTL) ||
  REFRESH_TOKEN_TTL <= 0
) {
  throw new Error("Tempo de expiração dos tokens inválido.");
}

// ==========================================================
// ACCESS TOKEN
// ==========================================================

// Gera um Access Token JWT para o usuário autenticado.
export async function generateAccessToken({ userId, familyId }) {
  return (
    new SignJWT({
      // Identifica a sessão de autenticação.
      sid: familyId,
    })

      // Define o algoritmo utilizado na assinatura.
      .setProtectedHeader({
        alg: "HS256",
        typ: "at+jwt",
      })

      // Identifica o usuário proprietário do token.
      .setSubject(userId)

      // Define um identificador único para o JWT.
      .setJti(randomUUID())

      // Identifica o emissor do token.
      .setIssuer(JWT_ISSUER)

      // Identifica o destinatário do token.
      .setAudience(JWT_AUDIENCE)

      // Registra a data de emissão.
      .setIssuedAt()

      // Define a data de expiração.
      .setExpirationTime(`${ACCESS_TOKEN_TTL}s`)

      // Assina o token utilizando a chave secreta.
      .sign(JWT_SECRET)
  );
}

// Verifica a assinatura e a validade do Access Token.
export async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, JWT_SECRET, {
    algorithms: ["HS256"],

    issuer: JWT_ISSUER,

    audience: JWT_AUDIENCE,

    typ: "at+jwt",

    requiredClaims: ["sub", "sid", "jti", "iat", "exp"],
  });

  // Valida os identificadores presentes no token.
  if (
    typeof payload.sub !== "string" ||
    typeof payload.sid !== "string" ||
    typeof payload.jti !== "string"
  ) {
    throw new Error("Identificadores do token inválidos.");
  }

  return payload;
}

// ==========================================================
// REFRESH TOKEN
// ==========================================================

// Gera o hash de um Refresh Token.
export function hashRefreshToken(token) {
  // Valida o formato do token recebido.
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new Error("Refresh Token inválido.");
  }

  return createHash("sha256").update(token).digest("hex");
}

// Gera um novo Refresh Token aleatório.
export function generateRefreshToken({
  expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL * 1000),
} = {}) {
  // Valida a data de expiração.
  if (
    !(expiresAt instanceof Date) ||
    !Number.isFinite(expiresAt.getTime()) ||
    expiresAt.getTime() <= Date.now()
  ) {
    throw new Error("Data de expiração inválida.");
  }

  // Gera um token aleatório de 256 bits.
  const token = randomBytes(32).toString("base64url");

  // Gera o hash que será armazenado no PostgreSQL.
  const tokenHash = hashRefreshToken(token);

  return {
    token,
    tokenHash,
    expiresAt,
  };
}
