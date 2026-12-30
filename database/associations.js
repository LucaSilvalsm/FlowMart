import User from "../src/Users/UserModel.js";
import Profile from "../src/Profiles/ProfileModel.js";
import FreelancerProfile from "../src/Freelancers/FreelancerProfileModel.js";
import RefreshToken from "../src/Auth/RefreshTokenModel.js";
import OAuthAccount from "../src/Auth/OAuthAccountModel.js";
import UserDocument from "../src/Users/UserDocumentModel.js";
// Define que um usuário possui um único perfil.
User.hasOne(Profile, {
    foreignKey: "userId",
    as: "profile",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// Define que um perfil pertence a um único usuário.
Profile.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});
// Define que um usuário pode possuir um perfil profissional.
User.hasOne(FreelancerProfile, {
    foreignKey: "userId",
    as: "freelancerProfile",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// Define que um perfil profissional pertence a um usuário.
FreelancerProfile.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});
// Define que um usuário pode possuir várias sessões.
User.hasMany(RefreshToken, {
    foreignKey: "userId",
    as: "refreshTokens",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// Define que cada Refresh Token pertence a um usuário.
RefreshToken.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});
// Define que um usuário pode vincular diferentes contas OAuth.
User.hasMany(OAuthAccount, {
    foreignKey: "userId",
    as: "oauthAccounts",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// Define que uma conta OAuth pertence a um usuário.
OAuthAccount.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// Define que um usuário pode possuir um único documento fiscal.
User.hasOne(UserDocument, {
    foreignKey: "userId",
    as: "document",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});

// Define que cada documento pertence a um único usuário.
UserDocument.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "RESTRICT",
    onUpdate: "CASCADE"
});
// Disponibiliza os Models com os relacionamentos configurados.
export { User, Profile, FreelancerProfile, RefreshToken, OAuthAccount, UserDocument };