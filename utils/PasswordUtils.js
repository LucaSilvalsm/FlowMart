import argon2 from "argon2";

// Define os parâmetros utilizados na geração do hash da senha.
const argon2Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

// Gera o hash da senha informada pelo usuário.
export async function hashPassword(password) {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Senha inválida.");
  }

  return argon2.hash(password, argon2Options);
}

// Verifica se a senha informada corresponde ao hash armazenado.
export async function verifyPassword(password, passwordHash) {
  // Contas criadas exclusivamente por OAuth podem não possuir senha.
  if (typeof passwordHash !== "string" || !passwordHash) {
    return false;
  }

  if (typeof password !== "string") {
    return false;
  }

  return argon2.verify(passwordHash, password);
}
