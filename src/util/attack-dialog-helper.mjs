import { api } from './api.mjs';
import { localize } from './localize.mjs'

/**
 * @param {HTMLElement} html
 * @param {string} key
 * @param {AttackDialog} dialog
 * @param {object} [options]
 * @param {boolean} [options.checked]
 * @param {boolean} [options.isConditional]
 * @param {string} [options.label]
 * @param {string} [options.title]
 */
export const addCheckToAttackDialog = (
    html,
    key,
    dialog,
    {
        checked = false,
        label = undefined,
        isConditional = false,
        title = undefined,
    } = {},
) => {
    if (!(dialog instanceof pf1.applications.ActionDialog)) {
        return;
    }

    if (label === undefined) {
        label = localize(key);
    }

    const group = isConditional ? 'conditionals' : 'flags';

    let container = html.querySelector(`fieldset.roll-bonuses-${group} .form-group`);

    if (!container) {
        container = document.createElement('div');
        container.classList.add('form-group', 'stacked', 'flags');
        const fieldset = document.createElement('fieldset');
        fieldset.classList.add(`roll-bonuses-${group}`);
        const legend = document.createElement('legend');
        const labelText = isConditional
            ? localize('PF1.Conditionals.many')
            : localize('PF1.Misc.Label');
        legend.textContent = labelText;
        fieldset.append(legend, container);

        const groups = html.querySelector('.flag-groups');
        if (groups) {
            groups.append(fieldset);
        }
        else {
            html.querySelector('.form-group')?.after(fieldset);
        }
    }

    if (container) {
        const labelElement = document.createElement('label');
        labelElement.classList.add('checkbox');
        labelElement.textContent = ` ${label} `;
        if (title) {
            labelElement.setAttribute('title', title);
        }

        // Apply the default once per dialog; the dialog re-renders on every change, and an
        // unticked default must stay unticked.
        if (checked && !DialogValueTracker.has(dialog.id, key)) {
            DialogValueTracker.track(dialog.id, key);
        }

        const input = document.createElement('input');
        input.setAttribute('type', 'checkbox');
        input.setAttribute('name', key);
        // No `conditional` or `flag` class: PF1 looks those up among its own options.
        if (title) {
            input.setAttribute('title', title);
        }

        input.checked = DialogValueTracker.getTracked(dialog.id, key);
        input.addEventListener('change', function () {
            if (this.checked) {
                DialogValueTracker.track(dialog.id, key);
            } else {
                DialogValueTracker.track(dialog.id, key, false);
            }
        });

        labelElement.insertBefore(input, labelElement.firstChild);
        container.appendChild(labelElement);
        dialog.setPosition();
    }
}

/**
 * @param {HTMLElement} html
 * @param {string} key
 * @param {AttackDialog} dialog
 * @param {object} options
 * @param {string[]} options.iconClasses
 * @param {string} [options.label]
 * @param {string} options.placeholder
 * @param {string} [options.value]
 */
export const addTextInputToAttackDialog = (
    html,
    key,
    dialog,
    {
        iconClasses,
        label = undefined,
        placeholder,
        value = '',
    },
) => {
    if (!(dialog instanceof pf1.applications.ActionDialog)) {
        return;
    }

    if (label === undefined) {
        label = localize(key);
    }

    let container = html.querySelector('div.form-group:has(input[name="damageBonus"])');

    if (container) {
        const formGroup = document.createElement('div');
        formGroup.classList.add('form-group');

        const labelElement = document.createElement('label');
        labelElement.textContent = label;
        formGroup.appendChild(labelElement);

        const formFields = document.createElement('div');
        formFields.classList.add('form-fields');
        formGroup.appendChild(formFields);

        const icon = document.createElement('i');
        icon.classList.add('fa-fw', 'roll-bonus-icon', ...iconClasses);
        icon.inert = true;
        formFields.appendChild(icon);

        const input = document.createElement('input');
        input.setAttribute('name', key);
        input.setAttribute('placeholder', placeholder);
        input.setAttribute('type', 'text');
        input.value = DialogValueTracker.getTracked(dialog.id, key) || value;

        input.addEventListener('change', function () {
            DialogValueTracker.track(dialog.id, key, this.value);
        });
        formFields.appendChild(input);

        container.after(formGroup);
        dialog.setPosition();
    }
}

/** @typedef {string} AppId */

class DialogValueTracker {

    /** @type {Map<AppId, Map<string, any>>} */
    static #trackedApplications = new Map();

    /**
     * @param {AppId} id
     * @param {string} key
     * @param {any} value
     */
    static track(id, key, value = true) {
        this.#trackedApplications.has(id)
            ? this.#trackedApplications.get(id)?.set(key, value)
            : this.#trackedApplications.set(id, new Map([[key, value]]));

        // remove any tracked ids that are no longer on screen
        const toRemove = [...this.#trackedApplications.keys()]
            // @ts-ignore
            .filter((key) => key !== id && !foundry.applications.instances.has(key));
        for (const key of toRemove) {
            this.#removeApp(key);
        }
    }

    /**
     * @param {AppId} id
     * @param {string} key
     */
    static getTracked(id, key) {
        return this.#trackedApplications.get(id)?.get(key) || false;
    }

    /**
     * Whether the key has a value for this app, ticked or not.
     * @param {AppId} id
     * @param {string} key
     */
    static has(id, key) {
        return !!this.#trackedApplications.get(id)?.has(key);
    }

    /**
     * @param {AppId} id
     * @param {string} key
     */
    static untrack(id, key) {
        return !!this.#trackedApplications.get(id)?.delete(key);
    }

    /** @param {AppId} id */
    static #removeApp(id) { this.#trackedApplications.delete(id); }
}

/**
 * @template {keyof ActionUseFormData} K
 * @param {ActionUse | ActionUseShared } actionUse
 * @param {K} key
 * @returns {ActionUseFormData[K] | undefined}
 */
export const getFormData = (actionUse, key) => {
    // Accepts the ActionUse or its shared data. The dialog merges every named input into `config`.
    const formValue = (actionUse.shared ?? actionUse).config?.[key];
    return formValue;
}

api.utils.addCheckToAttackDialog = addCheckToAttackDialog;
api.utils.addTextInputToAttackDialog = addTextInputToAttackDialog;
api.utils.getFormData = getFormData;
