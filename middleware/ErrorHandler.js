import AppError from "../utils/AppError.js";

// Middleware responsável pelo tratamento centralizado de erros.
export default function errorHandler(error, req, res, next) {
  // Encaminha o erro caso a resposta já tenha sido iniciada.
  if (res.headersSent) {
    return next(error);
  }

  // ==========================================================
  // ERROS CONHECIDOS DA APLICAÇÃO
  // ==========================================================

  // Trata os erros gerados pela classe AppError.
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      message: error.message,
      code: error.code,
    });
  }

  // ==========================================================
  // ERROS DE REQUISIÇÃO
  // ==========================================================

  // Trata requisições com JSON inválido.
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "JSON inválido.",
      code: "INVALID_JSON",
    });
  }

  // Trata requisições que excedem o tamanho permitido.
  if (error.type === "entity.too.large") {
    return res.status(413).json({
      message: "O conteúdo da requisição excede o limite permitido.",
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  // ==========================================================
  // ERROS INESPERADOS
  // ==========================================================

  // Registra detalhes do erro no ambiente de desenvolvimento.
  if (process.env.NODE_ENV === "development") {
    console.error("Erro interno da aplicação:", {
      method: req.method,
      path: req.path,
      name: error.name,
      message: error.message,
      code: error.code,
      stack: error.stack,
    });
  } else {
    // Registra informações básicas nos demais ambientes.
    console.error("Erro interno da aplicação:", {
      method: req.method,
      name: error.name,
    });
  }

  // Impede a exposição de detalhes internos ao cliente.
  return res.status(500).json({
    message: "Ocorreu um erro interno no servidor.",
    code: "INTERNAL_SERVER_ERROR",
  });
}
