// @ts-nocheck

import { MODULE_NAME } from "../consts.mjs";
import { LocalHookHandler, localHooks } from '../util/hooks.mjs';

/**
 * Lets bonuses such as Fate's Favored adjust a change's value by its type. There is no hook between a change's
 * evaluation and its use, so this wraps the evaluation.
 *
 * Changes made on the fly (by PF1 or by this module's bonuses) have no parent item and are left alone. This module
 * patches the value of its own before building them.
 *
 * @this {ItemChange}
 */
function evaluateChange(wrapped, ...args) {
    if (this.isEvaluated) return wrapped(...args);

    wrapped(...args);

    const actor = this.document?.actor;
    if (actor) {
        this.value = LocalHookHandler.fireHookWithReturnSync(localHooks.patchChangeValue, this.value, this.type, actor);
    }
}

Hooks.once('init', () => libWrapper.register(MODULE_NAME, 'pf1.models.components.Change.prototype.evaluate', evaluateChange, libWrapper.WRAPPER));
