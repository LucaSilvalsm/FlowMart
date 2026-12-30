import { Umzug, SequelizeStorage } from "umzug";
import { fileURLToPath, pathToFileURL } from "node:url";
import sequelize from "../config/database.js";

const migrator = new Umzug({
    migrations: {
        glob: [
            "migrations/*.js",
            {
                cwd: fileURLToPath(new URL(".", import.meta.url))
            }
        ],

        resolve: ({ name, path, context }) => {
            const loadMigration = () => {
                return import(pathToFileURL(path).href);
            };

            return {
                name,

                up: async () => {
                    const migration = await loadMigration();
                    return migration.up({ context });
                },

                down: async () => {
                    const migration = await loadMigration();
                    return migration.down({ context });
                }
            };
        }
    },

    context: sequelize.getQueryInterface(),

    storage: new SequelizeStorage({
        sequelize,
        tableName: "sequelize_meta"
    }),

    logger: console
});

try {
    await migrator.runAsCLI();
} finally {
    await sequelize.close();
}