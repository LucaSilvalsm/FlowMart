import { rateLimit } from "express-rate-limit";

// Cria um limitador de requisições reutilizável.
function createLimiter({
  windowMs,
  limit,
  message,
  code,
}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
      message,
      code,
    },
  });
}

// Limite global de requisições da API.
export const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: "Limite de requisições excedido.",
  code: "TOO_MANY_REQUESTS",
});

// Limite de tentativas de autenticação.
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Muitas tentativas de login. Tente novamente mais tarde.",
  code: "TOO_MANY_LOGIN_ATTEMPTS",
});

// Limite de tentativas de cadastro.
export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "Limite de tentativas de cadastro excedido.",
  code: "TOO_MANY_REGISTER_ATTEMPTS",
});

// Limite de solicitações de recuperação de senha.
export const forgotPasswordLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "Muitas solicitações de recuperação de senha.",
  code: "TOO_MANY_PASSWORD_RESET_ATTEMPTS",
});