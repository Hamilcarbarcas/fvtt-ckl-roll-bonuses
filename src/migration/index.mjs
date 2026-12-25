import { log } from './migration-log.mjs';
import { MODULE_NAME } from '../consts.mjs';
import { api } from '../util/api.mjs';
import { registerSetting } from '../util/settings.mjs';

class Settings {
    static get #migrationVersionKey() { return 'migration-version'; }
    static get #clientMigrationVersionKey() { return 'migration-version'; }

    static get worldMigrationVersion() {
        const version = /** @type {number} */ (/** @type {unknown} */ Settings.#getSetting(this.#migrationVersionKey));
        return version;
    }

    static set worldMigrationVersion(version) {
        game.settings.set(MODULE_NAME, this.#migrationVersionKey, version);
    }

    static get clientMigrationVersion() {
        const version = /** @type {number} */ (/** @type {unknown} */ Settings.#getSetting(this.#clientMigrationVersionKey));
        return version;
    }

    static set clientMigrationVersion(version) {
        game.settings.set(MODULE_NAME, this.#clientMigrationVersionKey, version);
    }

    // @ts-ignore
    static #getSetting(/** @type {string} */key) { return game.settings.get(MODULE_NAME, key); }

    static {
        registerSetting({
            config: false,
            defaultValue: -1,
            key: this.#migrationVersionKey,
            scope: 'world',
            settingType: Number,
        });
        registerSetting({
            config: false,
            defaultValue: -1,
            key: this.#clientMigrationVersionKey,
            scope: 'client',
            settingType: Number,
        });
    }
}

/**
 * One more than the number of migrations that exist (v1 to v6 and v23).
 *
 * Those are written for PF1 v11 data and finish on the v13 line, so they are not loaded here. A world older than
 * this has to be opened once on Foundry 13 with this module before it moves to 14.
 */
const currentMigrationVersion = 8;

const migrate = async () => {
    if (game.users.activeGM === game.user) {
        const current = Settings.worldMigrationVersion || 0;
        if (current !== -1 && current < currentMigrationVersion) {
            log(`Data may be at version ${current}, expected ${currentMigrationVersion}. If so, open the world on Foundry 13 first.`);
        }
        Settings.worldMigrationVersion = currentMigrationVersion;
    }

    Settings.clientMigrationVersion = currentMigrationVersion;
};

export default migrate;

api.migrate = { migrate };
