import { MODULE_NAME } from '../consts.mjs';

/**
 * "ItemChange" is used in damage tooltip source
 *
 * @param {{ name: string }} conditional
 * @param {ItemConditionalModifierSourceData} modifier
 * @param {object} [options]
 * @param {boolean} [options.isDamage]
 * @returns {Nullable<ItemChange>}
 */
export function conditionalModToItemChangeForDamageTooltip(conditional, modifier, { isDamage = false } = {}) {
    if (!modifier) return;

    const subTarget = modifier.target;
    if (subTarget !== 'attack' && subTarget !== 'damage') {
        return;
    }

    if (modifier.critical !== 'normal') {
        return;
    }

    if (modifier.subTarget !== 'allAttack' && modifier.subTarget !== 'allDamage') {
        return;
    }

    const change = new pf1.models.components.MetaChange({
        flavor: conditional.name,
        formula: modifier.formula,
        operator: 'add',
        priority: 0,
        target: subTarget,
        type: modifier.type || 'untyped',
    });
    if (isDamage) {
        change.type = modifier.type;
    }

    change.value = modifier.formula;
    

    return change;
}

/**
 * @param {object} args
 * @param {string} [args.name]
 * @param {Formula} args.value
 * @param {BuffTarget} [args.target]
 * @param {BonusTypes} [args.type]
 * @param {Formula} [args.formula]
 * @param {'add' | 'set'} [args.operator]
 * @param {string} [args.id]
 * @param {ItemChangeOptions} [options]
 * @return {ItemChange}
 */
export function createChange({
    name = undefined,
    type = 'untypedPerm',
    value,
    target = 'damage',
    formula = '',
    operator = 'add',
    id = '',
}, {
    parent,
} = { parent: undefined }) {
    const change = new pf1.models.components.MetaChange({
        flavor: name,
        formula: formula || value,
        type,
        operator,
        priority: 0,
        target,
        // PF1's id field refuses the dot in subskill ids (`knowledge.arcana`)
        ...(id ? { _id: id.replaceAll('.', '_') } : {}),
    }, {
        parent
    });

    change.value = value;

    return change;
}

/**
 * @param {object} args
 * @param {string} args.name
 * @param {Formula} args.value
 * @param {BuffTarget} [args.target]
 * @param {BonusTypes} [args.type]
 * @return {ItemChange}
 */
export function createChangeForTooltip({
    name,
    type = 'untypedPerm',
    value,
    target = 'damage',
}) {
    const change = new pf1.models.components.MetaChange({
        flavor: name,
        formula: value,
        type,
        operator: 'add',
        priority: 0,
        target,
    });

    change.value = value;

    return change;
}

/**
 *
 * @param {{ name: string }} conditional
 * @param {ItemConditionalModifierSourceData} modifier
 * @returns {Nullable<ModifierSource>}
 */
export function conditionalAttackTooltipModSource(conditional, modifier) {
    if (!modifier) return;

    const subTarget = modifier.target;
    if (subTarget !== 'attack' && subTarget !== 'damage') {
        return;
    }

    if (modifier.critical !== 'normal') {
        return;
    }

    if (modifier.subTarget !== 'allAttack' && modifier.subTarget !== 'allDamage') {
        return;
    }

    const source = {
        name: conditional.name,
        value: RollPF.safeTotal(modifier.formula),
        modifier: modifier.type,
        sort: 0,
    };

    return source;
}

/**
 * @param {DamageInputModel['types']} types
 * @returns {string}
 */
export function damageTypesToString(types) {
    const { names } = new pf1.models.action.DamagePartModel({ types });

    if (!names.length) {
        const untyped = pf1.registry.damageTypes.get('untyped')?.name;
        if (!untyped) {
            throw new Error("There's no `untyped` damage type in the pf1 config.");
        }
        return untyped;
    }

    return names.join(', ');
}

/**
 * @param {ItemPF} item
 * @param {string} key
 * @param {object} [options]
 * @param {boolean} [options.useCachedFormula]
 * @return {ItemConditional[]}
 */
export const loadConditionals = (item, key, { useCachedFormula = false } = {}) => {
    /** @type {ItemConditionalSourceData[]} */
    const flags = foundry.utils.deepClone(item.getFlag(MODULE_NAME, key) || []);

    flags.forEach((c) => {
        if (!c.name) c.name = item.name;
        Object.values(c.modifiers ?? {}).forEach((m) => {
            if (useCachedFormula) {
                const formula = item[MODULE_NAME][key]?.conditionals?.[c._id]?.[m._id];
                if (formula) {
                    m.formula = formula;
                }
            }
            // if (m.target === 'damage') {
            //     m.type = damageTypesToString(m.damageType)
            // }
        });
    });

    const conditionals = flags.map((d) => new pf1.models.components.Conditional(d));
    return conditionals;
}
