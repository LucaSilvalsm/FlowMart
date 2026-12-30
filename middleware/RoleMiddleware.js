import AppError from "../utils/AppError.js";

// Define os papéis existentes na plataforma.
const VALID_ROLES = [
    "ADMIN",
    "CONTRATANTE",
    "FREELANCER"
];

// Cria um middleware de autorização por papel.
export default function roleMiddleware(...allowedRoles) {

    // Valida a configuração dos papéis permitidos.
    if (
        allowedRoles.length === 0 ||
        allowedRoles.some(role => !VALID_ROLES.includes(role))
    ) {
        throw new Error(
            "Configuração inválida dos papéis permitidos."
        );
    }

    // Retorna o middleware responsável pela autorização.
    return (req, res, next) => {

        // Verifica se o usuário está autenticado.
        if (!req.user) {
            return next(new AppError(
                "Autenticação necessária.",
                401,
                "UNAUTHENTICATED"
            ));
        }

        // Verifica se o papel do usuário possui permissão.
        if (!allowedRoles.includes(req.user.role)) {
            return next(new AppError(
                "Você não possui permissão para esta operação.",
                403,
                "FORBIDDEN_ROLE"
            ));
        }

        // Autoriza o prosseguimento da requisição.
        return next();
    };
}