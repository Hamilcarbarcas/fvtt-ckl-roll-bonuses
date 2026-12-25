import { api } from './api.mjs';
import { getIdsFromItem } from './get-id-array-from-flag.mjs';
import { getSkillName } from './get-skill-name.mjs';
import { localize } from './localize.mjs';
import { distinct } from './unique-array.mjs';

export const allKnowledges = /** @type {const} */ ('all-knowledges');
const allCrafts = /** @type {const} */ ('all-crafts');
const allPerforms = /** @type {const} */ ('all-performs');
const allProfessions = /** @type {const} */ ('all-professions');

api.config.knowledgeSkills = [
    'arcana',
    'dungeoneering',
    'engineering',
    'geography',
    'history',
    'local',
    'nature',
    'nobility',
    'planes',
    'religion',
].map((id) => `knowledge.${id}`);

/** PF1 v11 skill ids, still found in flags saved before the v14 move. */
const LEGACY_SKILL_IDS = {
    acr: 'acrobatics', apr: 'appraise', art: 'artistry', blf: 'bluff', clm: 'climb', crf: 'craft',
    dev: 'disableDevice', dip: 'diplomacy', dis: 'disguise', esc: 'escapeArtist', fly: 'fly',
    han: 'handleAnimal', hea: 'heal', int: 'intimidate', kar: 'knowledge.arcana', kdu: 'knowledge.dungeoneering',
    ken: 'knowledge.engineering', kge: 'knowledge.geography', khi: 'knowledge.history', klo: 'knowledge.local',
    kna: 'knowledge.nature', kno: 'knowledge.nobility', kpl: 'knowledge.planes', kre: 'knowledge.religion',
    lin: 'linguistics', lor: 'lore', per: 'perception', prf: 'perform', pro: 'profession', rid: 'ride',
    sen: 'senseMotive', slt: 'sleightOfHand', spl: 'spellcraft', ste: 'stealth', sur: 'survival', swm: 'swim',
    umd: 'useMagicDevice',
};

/**
 * A stored skill id as PF1 v12 names it.
 * @param {string} id
 * @returns {string}
 */
export const toSkillId = (id) => {
    if (!id || typeof id !== 'string') return id;
    const [main, ...rest] = id.replace('.subSkills.', '.').split('.');
    return [LEGACY_SKILL_IDS[main] ?? main, ...rest].join('.');
};


/**
 * @typedef {SkillId | 'all-knowledges'} SkillIdChoices
 */


/**
 * @param {Nullable<ActorPF>} actor
 * @param {object} options
 * @param {boolean} [options.includeAll]
 * @param {boolean} [options.isEditable] sanity for me to simplify places that need this code
 * @returns {Partial<Record<SkillId, string>>}
 */
export const getSkillChoices = (
    actor,
    {
        includeAll = true,
        isEditable = true,
    } = {
            includeAll: true,
            isEditable: true
        }
) => {
    if (!isEditable) return {};

    // The actor's skill items, or without an actor every skill in the installed skill packs.
    /** @type {Record<string, string>} */
    let skills;
    if (actor) {
        skills = Object.fromEntries([...actor.skills.keys()].map((id) => [id, getSkillName(actor, id, 'fullName')]));
    }
    else {
        skills = Object.fromEntries(
            Object.entries(pf1.utils.packs.skills ?? {}).map(([id, { fullName }]) => [id, fullName])
        );
    }

    if (includeAll) {
        skills.craft = localize(allCrafts);
        skills.perform = localize(allPerforms);
        skills.profession = localize(allProfessions);
        delete skills.knowledge;
        skills[allKnowledges] = localize(allKnowledges);
    }
    else {
        ['craft', 'perform', 'profession', 'knowledge'].forEach((id) => delete skills[id]);
    }

    return /** @type {Record<SkillId, string>} */ skills;
};

/**
 * @param {Nullable<ActorPF>} actor
 * @param {ItemPF} item
 * @param {string} flag
 * @returns {string}
 */
export const getSkillHints = (actor, item, flag) => {
    /** @type {(SkillIdChoices)[]} */
    const ids = getIdsFromItem(item, flag).map(toSkillId);

    const names = ids.map((id) => {
        switch (id) {
            case 'craft': return localize(allCrafts);
            case 'perform': return localize(allPerforms);
            case 'profession': return localize(allProfessions);
            case allKnowledges: return localize(allKnowledges);
            default:
                try { return getSkillName(actor, id, 'fullName'); }
                catch { return id; }
        }
    });

    names.sort();
    return names.join(', ');
}

/**
 * @param {ActorPF} actor
 * @param {ItemPF} item
 * @param {string} flag
 * @returns {SkillId[]}
 */
export const getFlaggedSkillIdsFromItem = (actor, item, flag) => {
    /** @type {(SkillIdChoices)[]} */
    var skills = getIdsFromItem(item, flag).map(toSkillId);

    {
        const index = skills.indexOf(allKnowledges);
        if (index > -1) {
            skills.splice(index, 1);
            skills.push(...api.config.knowledgeSkills);
        }
    }

    /** @param {SkillId} id */
    const setupSubs = (id) => {
        if (skills.includes(id)) {
            skills.push(...[...actor.skills.keys()].filter((x) => x.startsWith(`${id}.`)));
        }
    }

    setupSubs('craft');
    setupSubs('perform');
    setupSubs('profession');

    return /** @type {SkillId[]} */ (skills);
}

/**
 * @param {ActorPF} actor
 * @param {string} flag
 * @param {string} [skillKey]
 * @returns {{ source: ItemPF, ids: SkillId[]}[]}
 */
export const getFlaggedSkillIdsBySourceFromActor = (actor, flag, skillKey = undefined) => {
    const sources = actor.itemFlags?.boolean[flag]?.sources ?? [];
    const mapped = sources.map((source) => ({
        source,
        ids: getFlaggedSkillIdsFromItem(actor, source, skillKey || flag),
    }))
    return mapped;
}

/**
 * @param {ActorPF} actor
 * @param {string[]} flags
 * @returns {SkillId[]}
 */
export const getFlaggedSkillIdsFromActor = (actor, ...flags) => {
    const all = flags.flatMap((flag) => getFlaggedSkillIdsBySourceFromActor(actor, flag).flatMap(x => x.ids));
    return distinct(all);
};
