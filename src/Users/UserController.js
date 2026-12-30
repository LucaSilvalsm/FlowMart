import UserService from "./UserService.js";
import AppError from "../../utils/AppError.js";

export default class UserController {
  constructor() {
    // Inicializa o serviço responsável pelo domínio de usuários.
    this.userService = new UserService();
  }

  // Realiza o cadastro de um novo usuário.
  async register(req, res, next) {
    try {
      // Garante que a requisição utilize o formato JSON.
      if (!req.is("application/json")) {
        throw new AppError(
          "O conteúdo da requisição deve ser JSON.",
          415,
          "UNSUPPORTED_MEDIA_TYPE",
        );
      }
      console.log("Depuração do cadastro:", {
        bodyDefinido: req.body !== undefined,
        tipoBody: typeof req.body,
        campos: Object.keys(req.body ?? {}),
        tipoNome: typeof req.body?.name,
      });
      // Extrai somente os campos permitidos no cadastro.
      const { name, email, password, role } = req.body ?? {};

      // Executa o serviço responsável pelo cadastro.
      const user = await this.userService.register({
        name,
        email,
        password,
        role,
      });

      // Retorna os dados do usuário cadastrado.
      return res.status(201).json({
        message: "Usuário cadastrado com sucesso.",
        user,
      });
    } catch (error) {
      // Encaminha o erro para o middleware centralizado.
      return next(error);
    }
  }
}
