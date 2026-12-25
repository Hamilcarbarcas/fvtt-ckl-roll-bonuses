import { MODULE_NAME } from '../consts.mjs';
import { api } from '../util/api.mjs';
import { localizeBonusLabel, localizeBonusTooltip } from '../util/localize.mjs';
import { Trait } from '../util/trait-builder.mjs';
import { addNodeToRollBonus } from './add-bonus-to-item-sheet.mjs';
import { createTemplate, templates } from './templates.mjs';

/**
 * @param {object} args
 * @param {Record<string, string> | string[]} [args.choices]
 * @param {FlagValue} [args.current]
 * @param {ItemPF} args.item
 * @param {string} args.journal
 * @param {string} args.key
 * @param {string} [args.description]
 * @param {boolean} [args.hasCustom]
 * @param {string} [args.label]
 * @param {number} [args.limit]
 * @param {string} [args.tooltip]
 * @param {HTMLElement} args.parent,
 * @param {object} options
 * @param {boolean} options.canEdit
 * @param {boolean} [options.isSubLabel]
 * @param {InputType} options.inputType
 */
export function traitInput({
    choices = {},
    description = '',
    hasCustom = true,
    item,
    journal,
    key,
    label = '',
    parent,
    tooltip = '',
    limit = 0,
}, {
    canEdit,
    inputType,
    isSubLabel = false,
}) {
    label ||= localizeBonusLabel(key);
    tooltip ||= localizeBonusTooltip(key);

    if (Array.isArray(choices)) {
        choices = choices.reduce((acc, curr) => ({ ...acc, [curr]: curr }), {});
    }

    let current = item.getFlag(MODULE_NAME, key) || [];
    const traits = new Trait(choices, current);
    current = traits.names;

    const div = createTemplate(
        templates.traitInput,
        {
            current,
            isSubLabel,
            journal,
            key,
            label,
            readonly: !canEdit,
            tooltip,
        },
    );
    addNodeToRollBonus(parent, div, item, canEdit, inputType);

    div.querySelectorAll('.trait-selector').forEach((element) => {
        element.addEventListener('click', async (event) => {
            event.preventDefault();

            const options = {
                description,
                document: item,
                name: `flags.${MODULE_NAME}.${key}`,
                title: label,
                subject: key,
                hasCustom,
                choices: Object.entries(/** @type {Record<string, string>} */ (choices)).map(([value, label]) => ({ value, label })),
                limit,
            };

            const app = Object.values(item.apps).find(
                (app) => app instanceof ChecklistSelector && app.options.name === options.name
            );
            if (app) {
                app.render({ force: true });
                app.bringToFront();
            } else {
                var created = new ChecklistSelector(options);
                await created.render({ force: true });
            }
        });
    });
}

api.inputs.traitInput = traitInput;

class ChecklistSelector extends pf1.applications.TraitSelector {
    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);

        const { description } = this.options;
        if (description && !this.element.querySelector('.ckl-description')) {
            const div = document.createElement('div');
            div.classList.add('ckl-description');
            div.innerHTML = description;
            div.setAttribute('style', 'margin-inline: 2rem; margin-block-end: 0.5rem; text-align: center;')
            this.element.querySelector('.trait-list')?.before(div);
        }
        this.#applyLimit();
    }

    /** @override */
    _onChangeForm(formConfig, event) {
        super._onChangeForm(formConfig, event);
        this.#applyLimit();
    }

    /** Locks the unticked boxes once the limit is reached. */
    #applyLimit() {
        const { limit } = this.options;
        if (!limit) return;
        const boxes = [...this.element.querySelectorAll('.trait-list input[type="checkbox"]')];
        const full = boxes.filter((box) => box.checked).length >= limit;
        boxes.forEach((box) => { box.disabled = full && !box.checked; });
    }
}
