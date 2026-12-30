import AuthService from "../src/Auth/AuthService.js";
import AppError from "../utils/AppError.js";

// Inicializa o serviço responsável pela autenticação.
const authService = new AuthService();

// Middleware responsável por autenticar requisições privadas.
export default async function authMiddleware(req, res, next) {
  try {
    // Recupera o cabeçalho de autorização.
    const authorization = req.get("Authorization");

    // Verifica se o cabeçalho foi informado.
    if (!authorization) {
      throw new AppError(
        "Autenticação necessária.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    // Valida o formato Bearer seguido de um JWT.
    const match = authorization.match(
      /^Bearer +([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i,
    );

    if (!match) {
      throw new AppError(
        "Cabeçalho de autorização inválido.",
        401,
        "INVALID_AUTHORIZATION_HEADER",
      );
    }

    // Extrai o Access Token do cabeçalho.
    const accessToken = match[1];

    // Valida o token, a conta e a situação da sessão.
    const authenticatedUser =
      await authService.authenticateAccessToken(accessToken);

    // Disponibiliza os dados autenticados para
    // os próximos middlewares e Controllers.
    req.user = authenticatedUser;

    // Autoriza o prosseguimento da requisição.
    return next();
  } catch (error) {
    // Indica o esquema de autenticação utilizado pela API.
    if (error instanceof AppError && error.statusCode === 401) {
      res.set("WWW-Authenticate", "Bearer");
    }

    // Encaminha o erro para o tratamento centralizado.
    return next(error);
  }
}
