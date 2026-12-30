import app from "./app.js";
import sequelize from "../config/database.js";
import "../database/associations.js";

const PORT = process.env.PORT || 3000;

async function bootstrap() {
    try {
        await sequelize.authenticate();

        console.log("PostgreSQL conectado com sucesso!");

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Servidor FlowMark rodando na porta ${PORT}`);
        });

    } catch (error) {
        console.error("Erro ao iniciar a aplicação:", error.message);
        process.exit(1);
    }
}

bootstrap();