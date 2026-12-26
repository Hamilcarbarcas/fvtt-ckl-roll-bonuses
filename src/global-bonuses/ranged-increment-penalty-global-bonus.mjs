import { Sources } from '../targeted/source-registration.mjs';
import { PositionalHelper } from '../util/positional-helper.mjs';
import { currentTargets } from '../util/get-current-targets.mjs';
import { customGlobalHooks, LocalHookHandler, localHooks } from '../util/hooks.mjs'
import { BaseGlobalBonus } from './base-global-bonus.mjs';
import { RangedIncrementPenaltyBonus } from './targeted/bonuses/ranged-increment-penalty-bonus.mjs';
import { addCheckToAttackDialog, getFormData } from '../util/attack-dialog-helper.mjs';
import { isRanged } from '../util/action-type-helpers.mjs';

/** @extends {BaseGlobalBonus} */
export class RangedIncrementPenaltyGlobalBonus extends BaseGlobalBonus {
    /**
     * @inheritdoc
     * @override
     * @returns {string}
     */
    static get bonusKey() { return 'range-increment-penalty'; }

    /**
     * @inheritdoc
     * @override
     * @returns {string}
     */
    static get journal() { return 'Compendium.ckl-roll-bonuses.roll-bonuses-documentation.JournalEntry.FrG2K3YAM1jdSxcC.JournalEntryPage.4A4bCh8VsQVbTsAY#ranged-increment-penalty'; }

    /**
     * @inheritdoc
     * @override
     * @param {ItemAction} action
     * @param {RollData} rollData
     */
    static initRollData(action, rollData) {
        if (rollData.rb.rangePenalty !== undefined) {
            return;
        }

        const isRangedAttack = isRanged(action?.item, action);
        if (!isRangedAttack) {
            return;
        }

        if (!['ft', 'm'].includes(rollData.action?.range?.units || '')) {
            return;
        }

        const range = RollPF.safeTotal(rollData.action?.range?.value ?? '0');
        if (!range) {
            return;
        }

        const maxIncrements = rollData.action?.range?.maxIncrements ?? Number.POSITIVE_INFINITY;
        if (!maxIncrements) {
            return;
        }

        rollData.rb.rangePenalty = {
            maxIncrements,
            penalty: 2,
            penaltyOffset: 0,
            range,
        };
    }

    /**
     * @inheritdoc
     * @override
     */
    static registerBonuses() {
        Sources.registerSource(RangedIncrementPenaltyBonus);
        RangedIncrementPenaltyBonus.init();
    }

    /**
     * @param {AttackDialog} dialog
     * @param {[HTMLElement]} html
     * @param {AttackDialogData} data
     */
    static addSkipRangeToDialog(dialog, html, data) {
        if (!(dialog instanceof pf1.applications.ActionDialog)) {
            return;
        }
        if (RangedIncrementPenaltyGlobalBonus.isDisabled() || RangedIncrementPenaltyGlobalBonus.isDisabledForActor(data.item?.actor)) {
            return;
        }

        const { rangePenalty } = dialog.rollData.rb ?? {};
        if (!rangePenalty) {
            return;
        }

        addCheckToAttackDialog(
            html,
            RangedIncrementPenaltyGlobalBonus.dialogDisableKey,
            dialog,
        );
    }

    /**
     * Per use, keyed by its shared data: the increment shown when the dialog opens, and whether PF1's own
     * automatic penalty is being held back for ours.
     *
     * @type {WeakMap<object, { increment?: number, replacesSystem?: boolean }>}
     */
    static #uses = new WeakMap();

    /**
     * The range data for this use, when this bonus is on and the action has range increments
     *
     * @param {ActionUse} actionUse
     */
    static #getRangeData({ actor, shared }) {
        if (!actor
            || RangedIncrementPenaltyGlobalBonus.isDisabled()
            || RangedIncrementPenaltyGlobalBonus.isDisabledForActor(actor)
        ) {
            return;
        }
        return shared?.rollData?.rb?.rangePenalty;
    }

    /**
     * Distance to the farthest target
     *
     * @param {ActionUse} actionUse
     * @param {number} range The length of one increment
     * @returns {{ distance: number, steps: number } | undefined}
     */
    static #measure({ actor, token }, range) {
        const actorToken = token || actor.getActiveTokens()[0];
        const targets = currentTargets();
        if (!actorToken || !targets.length) return;

        const distance = Math.max(0, ...targets.map((target) => new PositionalHelper(actorToken, target).distance()));
        return { distance, steps: Math.max(1, Math.ceil(distance / range)) };
    }

    /**
     * Shows our increment and penalty in the dialog instead of PF1's, which don't know about the bonuses.
     *
     * @param {ActionUse} actionUse
     */
    static prepareDialogRange(actionUse) {
        const { shared } = actionUse;
        const data = RangedIncrementPenaltyGlobalBonus.#getRangeData(actionUse);
        if (!data) return;

        const { config, overrides } = shared;
        if (overrides.rangeIncrementPenalty === undefined) {
            config.rangeIncrementPenalty = data.penalty;
        }
        if (overrides.rangeIncrement === undefined) {
            const measured = RangedIncrementPenaltyGlobalBonus.#measure(actionUse, data.range);
            if (measured) {
                config.rangeIncrement = Math.min(measured.steps, actionUse.action.range.maxIncrements || 1);
            }
            RangedIncrementPenaltyGlobalBonus.#uses.set(shared, { increment: config.rangeIncrement });
        }
    }

    /**
     * PF1 works out a penalty from the increment unless one is already set, so set 0 and add ours after.
     *
     * @param {ActionUse} actionUse
     */
    static holdSystemPenalty(actionUse) {
        const { shared } = actionUse;
        if (!RangedIncrementPenaltyGlobalBonus.#getRangeData(actionUse)) return;

        const isSkipped = getFormData(actionUse, RangedIncrementPenaltyGlobalBonus.dialogDisableKey);
        // NaN: the dialog's penalty box was cleared
        const isTyped = Number.isFinite(shared.config.rangePenalty);
        if (isTyped && !isSkipped) return;

        shared.config.rangePenalty = 0;
        const use = RangedIncrementPenaltyGlobalBonus.#uses.get(shared) ?? {};
        RangedIncrementPenaltyGlobalBonus.#uses.set(shared, { ...use, replacesSystem: true });
    }

    /**
     * @param {ActionUse} actionUse
     */
    static addRangedPenalty(actionUse) {
        const { shared } = actionUse;
        const use = RangedIncrementPenaltyGlobalBonus.#uses.get(shared);
        if (use?.replacesSystem) {
            use.replacesSystem = false;
            shared.config.rangePenalty = undefined;
        }

        const data = RangedIncrementPenaltyGlobalBonus.#getRangeData(actionUse);
        if (!data) {
            return;
        }
        if (getFormData(actionUse, RangedIncrementPenaltyGlobalBonus.dialogDisableKey)) {
            return;
        }
        // PF1 has already applied this one: a penalty typed into the dialog.
        if (Number.isFinite(shared.config.rangePenalty)) {
            return;
        }

        const { maxIncrements, penalty, penaltyOffset, range } = data;
        const { units } = actionUse.action.range;

        const picked = shared.overrides.rangeIncrement
            ?? (use?.increment !== undefined && shared.config.rangeIncrement !== use.increment ? shared.config.rangeIncrement : undefined);

        let distance, steps;
        if (picked > 0) {
            steps = picked;
            distance = steps * range;
        }
        else {
            const measured = RangedIncrementPenaltyGlobalBonus.#measure(actionUse, range);
            if (!measured) return;
            ({ distance, steps } = measured);

            if (steps > maxIncrements) {
                shared.reject = true;
                const message = currentTargets().length > 1
                    ? 'range-increment-error-plural'
                    : 'range-increment-error-singular';
                const args = { distance: distance.toFixed(1), max: maxIncrements * range, units };
                ui.notifications.warn(RangedIncrementPenaltyGlobalBonus._warning(message, args));
                return;
            }
        }

        const total = -(penalty * (steps - 1) + penaltyOffset);
        if (total < 0) {
            const args = { range: distance.toFixed(1), units };
            shared.attackBonus.push(`${total}[${RangedIncrementPenaltyGlobalBonus._attackLabel(RangedIncrementPenaltyGlobalBonus.bonusKey, args)}]`);
        }
    }

    /**
     * @param {ActionUse} actionUse
     * @param {ParsedContextNoteEntry[]} notes
     */
    static addSkipFootnote(actionUse, notes) {
        if (getFormData(actionUse, RangedIncrementPenaltyGlobalBonus.dialogDisableKey)) {
            notes.push(RangedIncrementPenaltyGlobalBonus.disabledFootnote);
        }
    }

    static {
        Hooks.on('renderActionDialog', RangedIncrementPenaltyGlobalBonus.addSkipRangeToDialog);
        Hooks.on('pf1.action.init', RangedIncrementPenaltyGlobalBonus.prepareDialogRange);
        Hooks.on(customGlobalHooks.actionUsePreApplyConfig, RangedIncrementPenaltyGlobalBonus.holdSystemPenalty);
        Hooks.on(customGlobalHooks.actionUseAlterRollData, RangedIncrementPenaltyGlobalBonus.addRangedPenalty);
        LocalHookHandler.registerHandler(localHooks.actionUseFootnotes, RangedIncrementPenaltyGlobalBonus.addSkipFootnote)
    }
}
