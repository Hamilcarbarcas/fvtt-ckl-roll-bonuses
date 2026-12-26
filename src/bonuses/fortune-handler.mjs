import { MODULE_NAME } from '../consts.mjs';
import { getSkillName } from '../util/get-skill-name.mjs';
import { toSkillId } from '../util/get-skills.mjs';
import { LocalHookHandler, localHooks } from '../util/hooks.mjs';
import { registerItemHint } from '../util/item-hints.mjs';
import { localize } from '../util/localize.mjs';
import { registerSetting } from '../util/settings.mjs';

const fortune = 'fortune';
const misfortune = 'misfortune';

const abilityFortune = 'fortune-ability';
const abilityMisfortune = 'misfortune-ability';
const attackFortune = 'fortune-attack';
const attackMisfortune = 'misfortune-attack';
const babFortune = 'fortune-bab';
const babMisfortune = 'misfortune-bab';
const clFortune = 'fortune-cl';
const clMisfortune = 'misfortune-cl';
const cmbFortune = 'fortune-cmb';
const cmbMisfortune = 'misfortune-cmb';
const concentrationFortune = 'fortune-concentration';
const concentrationMisfortune = 'misfortune-concentration';
const initFortune = 'fortune-init';
const initWarsightFortune = 'fortune-warsight-init';
const initMisfortune = 'misfortune-init';
const saveFortune = 'fortune-save';
const saveMisfortune = 'misfortune-save';
const selfFortune = 'fortune-self-item';
const selfMisfortune = 'misfortune-self-item';
const skillFortune = 'fortune-skill';
const skillMisfortune = 'misfortune-skill';

/**
 * @type {{[key: string]: (key?: string, actor?: Nullable<ActorPF>) => string}}
 */
let fortuneHintLookup = {};

/**
 * Counts the amount of items that have a given boolean flags
 * @param {EmbeddedCollection<ItemPF>} items
 * @param {string[]} flags
 * @returns {{[key: string]: number}} - the count of items that have the given boolean flags
 */
const countBFlags = (items, ...flags) => {
    const count = Object.fromEntries(flags.map((flag) => [flag, 0]));

    (items || []).forEach((/** @type {ItemPF} */item) => {
        if (!item.isActive) return;

        flags.forEach((flag) => {
            if (item.hasItemBooleanFlag(flag)) {
                count[flag]++;
            }
        });
    });

    return count;
}

Hooks.once('ready', () => {
    fortuneHintLookup = {
        // @ts-ignore - because I typed Abilities too strongly and ignoring here is easier
        [abilityFortune]: (key) => key ? pf1.config.abilities[key] : localize('PF1.AbilityScore.one'),
        [attackFortune]: (key) => !key ? localize('PF1.Attack.one') : key === 'melee' ? localize('PF1.Melee') : localize('PF1.Ranged'),
        [babFortune]: () => localize('PF1.BAB.Abbr'),
        [clFortune]: (_key) => localize('PF1.CasterLevel.Label'),
        [cmbFortune]: (_key) => localize('PF1.CMB.Abbr'),
        [concentrationFortune]: (_key) => localize('PF1.Concentration.Label'),
        [initFortune]: () => localize('PF1.Initiative.Label'),
        [initWarsightFortune]: () => localize('PF1.Initiative.Label'),
        // @ts-ignore - because I typed SavingThrows too strongly and ignoring here is easier
        [saveFortune]: (key) => key ? pf1.config.savingThrows[key]?.label : localize('PF1.Save'),
        [selfFortune]: () => localize('target-choice.self'),
        // @ts-ignore
        [skillFortune]:
            (/** @type {SkillId | undefined} */ key, actor) => !key ? localize('PF1.Skill.many') : getSkillName(actor, toSkillId(key)) || key,
    };
});


class Settings {
    static get #fortuneStacksKey() { return 'fortuneStacks'; }

    static get fortuneStacks() { return Settings.#getSetting(this.#fortuneStacksKey); }
    static #getSetting(/** @type {string} */key) { return game.settings.get(MODULE_NAME, key); }

    static {
        registerSetting({ key: this.#fortuneStacksKey, settingType: Boolean, defaultValue: true });
    }
}

registerItemHint((hintcls, actor, item, _data) => {
    const bFlags = [...(item.system?.flags?.boolean ?? [])];

    const fortunes = bFlags.filter(flag => flag.startsWith('fortune'));
    const misfortunes = bFlags.filter(flag => flag.startsWith('misfortune'));

    const  /** @type {Hint[]} */ hints = [];

    const buildHint = (
        /** @type {string[]} */ found,
        /** @type {boolean} */ isFortune,
    ) => {
        if (!found.length) return;

        const base = isFortune ? fortune : misfortune;
        let label = localize(base);
        let /**@type {string[]}*/ extra = [];

        found.forEach(f => {
            if (f === base) return;

            let [fType, ...rest] = f.split('_');
            const key = rest.join('_');
            extra.push(fortuneHintLookup[fType.slice(isFortune ? 0 : 3)](key, actor));
        });

        if (extra.length) {
            extra.sort();
            label = `${label} (${extra.join(', ')})`;
        }
        hints.push(hintcls.create(label, [], {}));
    }

    buildHint(fortunes, true);
    buildHint(misfortunes, false);

    return hints;
});

/**
 *
 * @param {object} options
 * @param {Nullable<string>} [options.dice]
 * @param {Nullable<number>} [options.fortuneCount]
 * @param {Nullable<number>} [options.misfortuneCount]
 * @returns
 */
export const handleFortune = (options) => {
    options.dice ||= '1d20';
    options.fortuneCount ||= 0;
    options.misfortuneCount ||= 0;

    const roll = RollPF.create(options.dice).evaluateSync({ maximize: true });
    const dice = roll.dice[0];
    if (!dice) {
        // no actual roll, a static number was probably given
        return;
    }
    const { modifiers, results } = dice;
    const totalThrown = results.length;
    if (roll.dice.length !== 1 // if there was more than a single dice term
        || dice.faces !== 20 // if the die is not a d20
        || modifiers.length > 1 // if there were somehow multiple dice modifier text on the throw
        || results.filter(x => !x.discarded).length !== 1 // if more than a single die was kept into the result
    ) {
        // then don't calculate fortune/misfortune because it's a weird roll that either I can't assume the rules for or the system won't allow
        return;
    }

    const mod = modifiers[0] || '';
    if (mod.includes('dh') || mod.includes('kl')) {
        options.misfortuneCount += (totalThrown - 1);
    }
    else if (mod.includes('kh') || mod.includes('dl')) {
        options.fortuneCount += (totalThrown - 1);
    }

    if (options.fortuneCount === options.misfortuneCount) {
        if (!options.dice) {
            options.dice = '1d20';
        }
        return;
    }

    const qty = Settings.fortuneStacks
        ? Math.abs(options.fortuneCount - options.misfortuneCount) + 1
        : 2;

    if (options.fortuneCount > options.misfortuneCount) {
        options.dice = `${qty}d20kh`;
    }
    else if (options.misfortuneCount > options.fortuneCount) {
        options.dice = `${qty}d20kl`;
    }
};

/**
 * @param {{ dice?: string }} options
 * @param {number} fortuneCount
 * @param {number} misfortuneCount
 */
const applyFortune = (options, fortuneCount, misfortuneCount) => {
    if (!fortuneCount && !misfortuneCount) return;
    const result = { dice: options.dice, fortuneCount, misfortuneCount };
    handleFortune(result);
    options.dice = result.dice;
};

Hooks.on('pf1.roll.initiative.configure', (
    /** @type {ActorPF} */ actor,
    /** @type {{ dice?: string; }} */ options,
) => {
    if (!actor?.items?.size) return;

    const count = countBFlags(actor.items, fortune, misfortune, initFortune, initMisfortune, initWarsightFortune);
    applyFortune(
        options,
        count[fortune] + count[initFortune] + (count[initWarsightFortune] ? 2 : 0),
        count[misfortune] + count[initMisfortune],
    );
});

const actionUseProcessFortune = (
    /** @type {ActionUse} */ actionUse,
) => {
    const { action, item } = actionUse;
    if (!item?.actor) return;

    const options = {
        fortuneCount: 0,
        misfortuneCount: 0,
        dice: actionUse.shared.config.dice,
    }

    if (item.hasItemBooleanFlag(selfFortune)) {
        options.fortuneCount++;
    }
    else if (item.hasItemBooleanFlag(selfMisfortune)) {
        options.misfortuneCount++;
    }

    const fortunesToFind = [fortune, attackFortune];
    const misfortunesToFind = [misfortune, attackMisfortune];

    switch (action.actionType) {
        case 'msak':
        case 'mwak':
            fortunesToFind.push(`${attackFortune}_melee`);
            misfortunesToFind.push(`${attackMisfortune}_melee`);
            break;
        case 'rsak':
        case 'rwak':
        case 'twak':
            fortunesToFind.push(`${attackFortune}_ranged`);
            misfortunesToFind.push(`${attackMisfortune}_ranged`);
            break;
        case 'mcman':
            fortunesToFind.push(`${attackFortune}_melee`);
            fortunesToFind.push(cmbFortune);
            fortunesToFind.push(`${cmbFortune}_melee`);
            misfortunesToFind.push(`${attackMisfortune}_melee`);
            misfortunesToFind.push(cmbMisfortune);
            misfortunesToFind.push(`${cmbMisfortune}_melee`);
            break;
        case 'rcman':
            fortunesToFind.push(`${attackFortune}_ranged`);
            fortunesToFind.push(cmbFortune);
            fortunesToFind.push(`${cmbFortune}_ranged`);
            misfortunesToFind.push(`${attackMisfortune}_ranged`);
            misfortunesToFind.push(cmbMisfortune);
            misfortunesToFind.push(`${cmbMisfortune}_ranged`);
            break;
    }

    const count = countBFlags(item.actor.items, ...fortunesToFind, ...misfortunesToFind);

    fortunesToFind.forEach((f) => options.fortuneCount += count[f]);
    misfortunesToFind.forEach((f) => options.misfortuneCount += count[f]);

    handleFortune(options);
    actionUse.shared.config.dice = options.dice;
};
LocalHookHandler.registerHandler(localHooks.actionUseProcess, actionUseProcessFortune)

Hooks.on('pf1.roll.skill.configure', (
    /** @type {ActorPF} */ actor,
    /** @type {string} */ skillId,
    /** @type {{ fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const count = countBFlags(actor?.items, fortune, misfortune, skillFortune, skillMisfortune);
    // Flags saved before v14 carry the old skill ids.
    actor?.items.forEach((item) => {
        if (!item.isActive) return;
        for (const flag of item.system.flags?.boolean ?? []) {
            const [type, ...rest] = flag.split('_');
            if (toSkillId(rest.join('_')) !== skillId) continue;
            if (type === skillFortune) fortuneCount++;
            else if (type === skillMisfortune) misfortuneCount++;
        }
    });

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[skillFortune];
    misfortuneCount += count[skillMisfortune];

    applyFortune(options, fortuneCount, misfortuneCount);
});

Hooks.on('pf1.roll.bab.configure', (
    /** @type {ActorPF} */ actor,
    /** @type {{ fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const count = countBFlags(actor?.items, fortune, misfortune, babFortune, babMisfortune);

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[babFortune];
    misfortuneCount += count[babMisfortune];

    applyFortune(options, fortuneCount, misfortuneCount);
});

Hooks.on('pf1.roll.cl.configure', (
    /** @type {{ items: EmbeddedCollection<ItemPF>; }} */ actor,
    /** @type {{ identifier: string }} */ spellcasting,
    /** @type {{ rollData: RollData; fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const ids = [spellcasting.identifier];

    const idFortunes = ids.map((id) => `${clFortune}_${id}`);
    const idMisfortunes = ids.map((id) => `${clMisfortune}_${id}`);

    const count = countBFlags(actor?.items, fortune, misfortune, clFortune, clMisfortune, ...idFortunes, ...idMisfortunes);

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[clFortune];
    misfortuneCount += count[clMisfortune];

    idFortunes.forEach((id) => fortuneCount += count[id]);
    idMisfortunes.forEach((id) => misfortuneCount += count[id]);

    applyFortune(options, fortuneCount, misfortuneCount);
});

Hooks.on('pf1.roll.concentration.configure', (
    /** @type {ActorPF} */ actor,
    /** @type {{ identifier: string }} */ spellcasting,
    /** @type {{ rollData: RollData; fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const ids = [spellcasting.identifier];

    const idFortunes = ids.map((id) => `${concentrationFortune}_${id}`);
    const idMisfortunes = ids.map((id) => `${concentrationMisfortune}_${id}`);

    const count = countBFlags(actor?.items, fortune, misfortune, concentrationFortune, concentrationMisfortune, ...idFortunes, ...idMisfortunes);

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[concentrationFortune];
    misfortuneCount += count[concentrationMisfortune];

    idFortunes.forEach((id) => fortuneCount += count[id]);
    idMisfortunes.forEach((id) => misfortuneCount += count[id]);

    applyFortune(options, fortuneCount, misfortuneCount);
});

const handleAbility = (
    /** @type {ActorPF} */ actor,
    /** @type {keyof Abilities} */ ability,
    /** @type {{ fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const count = countBFlags(actor?.items, fortune, misfortune, abilityFortune, abilityMisfortune, `${abilityFortune}_${ability}`, `${abilityMisfortune}_${ability}`);

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[abilityFortune];
    misfortuneCount += count[abilityMisfortune];

    fortuneCount += count[`${abilityFortune}_${ability}`];
    misfortuneCount += count[`${abilityMisfortune}_${ability}`];

    applyFortune(options, fortuneCount, misfortuneCount);
};
Hooks.on('pf1.roll.ability.configure', handleAbility);

const handleSavingThrow = (
    /** @type {ActorPF} */ actor,
    /** @type {keyof SavingThrows} */ savingThrowId,
    /** @type {{ fortuneCount: number; misfortuneCount: number; }} */ options,
) => {
    let fortuneCount = 0;
    let misfortuneCount = 0;

    const count = countBFlags(actor?.items, fortune, misfortune, saveFortune, saveMisfortune, `${saveFortune}_${savingThrowId}`, `${saveMisfortune}_${savingThrowId}`);

    fortuneCount += count[fortune];
    misfortuneCount += count[misfortune];
    fortuneCount += count[saveFortune];
    misfortuneCount += count[saveMisfortune];

    fortuneCount += count[`${saveFortune}_${savingThrowId}`];
    misfortuneCount += count[`${saveMisfortune}_${savingThrowId}`];

    applyFortune(options, fortuneCount, misfortuneCount);
};
Hooks.on('pf1.roll.save.configure', handleSavingThrow);
