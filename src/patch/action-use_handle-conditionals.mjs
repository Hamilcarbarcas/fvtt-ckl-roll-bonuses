/**
 * @param {ActionUse} actionUse
 * @param {ItemConditional[]} conditionals
 */
export const handleConditionals = async (actionUse, conditionals) => {
    if (!conditionals?.length) return;

    const { rollData, shared } = actionUse;

    /** @type {RollData['conditionals']} */
    const rollDataConds = {};

    for (const conditional of conditionals) {
        const tag = pf1.utils.createTag(conditional.name);
        for (const [modKey, modifier] of conditional.modifiers.entries()) {
            // Ignore poorly configured modifiers
            if (!modifier.target || !modifier.formula?.length || modifier.formula === '0') {
                continue;
            }

            // Adds a formula's result to rollData to allow referencing it.
            // Due to being its own roll, this will only correctly work for static formulae.
            const conditionalRoll = await RollPF.safeRoll(modifier.formula + '', rollData, undefined, undefined, {
                allowInteractive: false,
            });
            if (conditionalRoll.err) {
                ui.notifications.warn(
                    game.i18n.format("PF1.Warning.ConditionalRoll", { number: modKey, name: conditional.name })
                );
                // Skip modifier to avoid multiple errors from one non-evaluating entry
                continue;
            }

            rollDataConds[tag] ??= {};
            rollDataConds[tag][modKey] = conditionalRoll.total;

            // Create a key string for the formula array
            const partString = modifier.partID;

            // Add formula in simple format
            switch (modifier.target) {
                case "attack":
                case "effect":
                case "misc":
                case "charges":
                case "dc":
                case "cl": {
                    const hasFlavor = /\[.*\]/.test(modifier.formula + '');
                    const flavoredFormula = hasFlavor ? modifier.formula : `(${modifier.formula})[${pf1.utils.formula.safeFlair(conditional.name)}]`;
                    shared.conditionalPartsCommon[partString] = [
                        ...(shared.conditionalPartsCommon[partString] ?? []),
                        flavoredFormula,
                    ];
                    break;
                }
                // Add formula as array for damage
                case "damage":
                    shared.conditionalPartsCommon[partString] = [
                        ...(shared.conditionalPartsCommon[partString] ?? []),
                        [modifier.formula, modifier.damageType, false],
                    ];
                    break;
                // Used for the enhancement override in rollAttack and rollDamage
                case "enhancement":
                    shared.conditionalPartsCommon.enhancement = [
                        ...(shared.conditionalPartsCommon.enhancement ?? []),
                        conditionalRoll.total,
                    ];
                    break;
                // Add formula to the size property
                case "size":
                    rollData.size += conditionalRoll.total;
                    if (rollData.item) {
                        rollData.item.size += conditionalRoll.total;
                    }
                    break;
                case "critMult":
                    rollData.critMultBonus += conditionalRoll.total;
                    break;
                default:
                    console.warn("Invalid conditional target:", modifier.target);
                    break;
            }
        }
    }

    // Expand data into rollData to enable referencing in formulae
    rollData.conditionals = rollDataConds;

    // Add specific pre-rolled rollData entries
    for (const target of ["cl", "dc", "charges"]) {
        const cond = shared.conditionalPartsCommon[target];
        if (!cond) continue;
        const formula = cond.join(" + ");

        const roll = await RollPF.safeRoll(formula, rollData, { target, formula });
        switch (target) {
            case "cl":
                rollData.cl ||= 0;
                rollData.cl += roll.total;
                break;
            case "dc":
                rollData.dcBonus ||= 0;
                rollData.dcBonus += roll.total;
                break;
            case "charges":
                rollData.chargeCostBonus ||= 0;
                rollData.chargeCostBonus += roll.total;
                break;
        }
    }
};
