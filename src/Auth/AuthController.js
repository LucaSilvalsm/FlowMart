import AuthService from "./AuthService.js";
import AppError from "../../utils/AppError.js";

export default class AuthController {
  constructor() {
    // Inicializa o serviço responsável pela autenticação.
    this.authService = new AuthService();
  }

  // Realiza a autenticação do usuário.
  async login(req, res, next) {
    try {
      // Garante que a requisição utilize JSON.
      if (!req.is("application/json")) {
        throw new AppError(
          "O conteúdo da requisição deve ser JSON.",
          415,
          "UNSUPPORTED_MEDIA_TYPE",
        );
      }

      // Extrai as credenciais enviadas pelo cliente.
      const { email, password } = req.body ?? {};

      // Executa as regras de autenticação.
      const result = await this.authService.login({
        email,
        password,
      });

      // Armazena o Refresh Token em um cookie HttpOnly.
      res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV !== "development",
        sameSite: "strict",
        path: "/api/v1/auth",
        expires: new Date(result.refreshExpiresAt),
      });

      // Impede o armazenamento da resposta em cache.
      res.set("Cache-Control", "no-store");

      // Retorna somente os dados autorizados ao cliente.
      return res.status(200).json({
        message: "Login realizado com sucesso.",
        accessToken: result.accessToken,
        tokenType: "Bearer",
        user: result.user,
      });
    } catch (error) {
      // Encaminha o erro para o middleware centralizado.
      return next(error);
    }
  }
  // Recupera os dados do usuário autenticado.
  async me(req, res) {
    // Recupera os dados disponibilizados pelo AuthMiddleware.
    const { id, email, role, status } = req.user;

    // Impede o armazenamento da resposta em cache.
    res.set("Cache-Control", "no-store");

    // Retorna somente as informações autorizadas.
    return res.status(200).json({
      user: {
        id,
        email,
        role,
        status,
      },
    });
  }
}
