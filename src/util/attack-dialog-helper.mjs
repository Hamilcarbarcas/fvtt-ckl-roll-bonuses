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

        // The value lives in the use's own config, where the dialog puts it on submit anyway. The dialog
        // re-renders on every change, and an unticked default must stay unticked.
        const { config } = dialog.shared;
        config[key] ??= getFormData(dialog.shared, key) ?? checked;

        const input = document.createElement('input');
        input.setAttribute('type', 'checkbox');
        input.setAttribute('name', key);
        // No `conditional` or `flag` class: PF1 looks those up among its own options.
        if (title) {
            input.setAttribute('title', title);
        }

        input.checked = !!config[key];
        input.addEventListener('change', () => { config[key] = input.checked; });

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
        const { config } = dialog.shared;
        input.value = config[key] ?? value;
        input.addEventListener('change', () => { config[key] = input.value; });
        formFields.appendChild(input);

        container.after(formGroup);
        dialog.setPosition();
    }
}

/**
 * @template {keyof ActionUseFormData} K
 * @param {ActionUse | ActionUseShared } actionUse
 * @param {K} key
 * @returns {ActionUseFormData[K] | undefined}
 */
export const getFormData = (actionUse, key) => {
    // Accepts the ActionUse or its shared data. The dialog merges every named input into `config`.
    // That merge nests a name with dots (`global-bonus.dialog-disable.…`), so a plain lookup misses it.
    const { config } = actionUse.shared ?? actionUse;
    return config ? foundry.utils.getProperty(config, key) : undefined;
}

api.utils.addCheckToAttackDialog = addCheckToAttackDialog;
api.utils.addTextInputToAttackDialog = addTextInputToAttackDialog;
api.utils.getFormData = getFormData;
