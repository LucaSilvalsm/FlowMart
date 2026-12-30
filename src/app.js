import express from "express";
import cors from "cors";

import router from "./Router/index.js";
import errorHandler from "../middleware/ErrorHandler.js";

const app = express();

// ==========================================================
// MIDDLEWARES GLOBAIS
// ==========================================================

// Configura o compartilhamento de recursos entre origens.
app.use(cors());

// Interpreta requisições JSON e limita o tamanho do conteúdo.
app.use(
  express.json({
    limit: "16kb",
  }),
);

// ==========================================================
// ROTAS PRINCIPAIS
// ==========================================================

// Rota principal da aplicação.
app.get("/", (req, res) => {
  return res.status(200).json({
    message: "API FlowMark",
  });
});

// Rota de verificação da aplicação.
app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "OK",
  });
});

// ==========================================================
// ROTAS DA API
// ==========================================================

// Registra as rotas de todos os domínios.
app.use("/api/v1", router);

// ==========================================================
// TRATAMENTO DE ERROS
// ==========================================================

// Registra o middleware centralizado de tratamento de erros.
app.use(errorHandler);

export default app;
