// Classe responsável por padronizar os erros da aplicação.
export default class AppError extends Error {
  constructor(message, statusCode = 400, code = "APP_ERROR") {
    // Define a mensagem original do erro.
    super(message);

    this.name = "AppError";

    // Define o código HTTP associado ao erro.
    this.statusCode = statusCode;

    // Define um código interno para identificação do erro.
    this.code = code;
  }
}
