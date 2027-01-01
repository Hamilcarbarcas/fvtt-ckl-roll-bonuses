import { HIDE_TAG_FLAG, MODULE_NAME, TAG_ICON_FLAG, TAG_NAME_FLAG } from '../consts.mjs';
import { api } from '../util/api.mjs';
import { handleJournalClick } from '../util/handle-journal-click.mjs';
import { localize } from '../util/localize.mjs';
import { showBonusPicker } from './bonus-picker.mjs';
import { createTemplate, templates } from './templates.mjs';

const bonusSectionSelector = '#ckl-roll-bonus-container'
const containerSelector = '.bonuses';

// The sheet redraws in parts. Every bonus adds its inputs again on each render, so clear the last render's section
// first. This module loads before the bonuses, so this handler runs before theirs.
Hooks.on('renderItemSheetPF', (_app, /** @type {HTMLElement} */ html) => html.querySelector(bonusSectionSelector)?.remove());

const openDocumenation = async () => {
    const uuid = 'Compendium.ckl-roll-bonuses.roll-bonuses-documentation.JournalEntry.FrG2K3YAM1jdSxcC';
    const doc = await fromUuid(uuid);
    doc.sheet.render(true);
}

/**
 * LOCAL: "Tag Name" row for a bonus source. No `name` attribute, so the V1 sheet's
 * submit-on-change and submit-on-close never sweep it onto items nobody configured;
 * it saves itself instead.
 *
 * @param {Element} section
 * @param {ItemPF} item
 * @param {boolean} canEdit
 */
const addTagNameField = (section, item, canEdit) => {
    if (!item[MODULE_NAME]?.bonuses?.length) return;

    const row = document.createElement('div');
    row.classList.add('form-group', 'ckl-tag-name');
    row.dataset.tooltip = localize('tag-name.tooltip');

    const label = document.createElement('label');
    label.textContent = localize('tag-name.label');

    const fields = document.createElement('div');
    fields.classList.add('form-fields');

    const input = document.createElement('input');
    input.type = 'text';
    input.value = /** @type {string} */ (item.getFlag(MODULE_NAME, TAG_NAME_FLAG) ?? '');
    input.placeholder = item.name;
    const hidden = !!item.getFlag(MODULE_NAME, HIDE_TAG_FLAG);
    input.disabled = !canEdit || hidden;
    input.addEventListener('change', async (event) => {
        event.stopPropagation();
        const value = input.value.trim();
        if (value) await item.setFlag(MODULE_NAME, TAG_NAME_FLAG, value);
        else await item.unsetFlag(MODULE_NAME, TAG_NAME_FLAG);
    });

    const icon = /** @type {string | boolean | undefined} */ (item.getFlag(MODULE_NAME, TAG_ICON_FLAG));
    const iconLabel = document.createElement('label');
    iconLabel.classList.add('checkbox');
    iconLabel.dataset.tooltip = localize('tag-name.icon-tooltip');
    const useIcon = document.createElement('input');
    useIcon.type = 'checkbox';
    useIcon.checked = !!icon;
    useIcon.disabled = !canEdit || hidden;
    useIcon.addEventListener('change', async (event) => {
        event.stopPropagation();
        if (useIcon.checked) await item.setFlag(MODULE_NAME, TAG_ICON_FLAG, true);
        else await item.unsetFlag(MODULE_NAME, TAG_ICON_FLAG);
    });
    iconLabel.append(useIcon, ` ${localize('tag-name.icon')}`);

    /** @type {HTMLImageElement[]} */
    const thumbnail = [];
    if (icon && !hidden) {
        const img = document.createElement('img');
        img.src = typeof icon === 'string' ? icon : item.img;
        if (canEdit) {
            img.dataset.tooltip = localize('tag-name.icon-pick');
            img.addEventListener('click', () => {
                new foundry.applications.apps.FilePicker.implementation({
                    type: 'image',
                    current: typeof icon === 'string' ? icon : item.img,
                    callback: (/** @type {string} */ path) => item.setFlag(MODULE_NAME, TAG_ICON_FLAG, path || true),
                }).render({ force: true });
            });
        }
        thumbnail.push(img);
    }

    const hideLabel = document.createElement('label');
    hideLabel.classList.add('checkbox');
    hideLabel.dataset.tooltip = localize('tag-name.hide-tooltip');
    const hide = document.createElement('input');
    hide.type = 'checkbox';
    hide.checked = hidden;
    hide.disabled = !canEdit;
    hide.addEventListener('change', async (event) => {
        event.stopPropagation();
        input.disabled = hide.checked;
        useIcon.disabled = hide.checked;
        if (hide.checked) await item.setFlag(MODULE_NAME, HIDE_TAG_FLAG, true);
        else await item.unsetFlag(MODULE_NAME, HIDE_TAG_FLAG);
    });
    hideLabel.append(hide, ` ${localize('tag-name.hide')}`);

    fields.append(input, ...thumbnail, iconLabel, hideLabel);
    row.append(label, fields);
    section.append(row);
}

/**
 * @param {HTMLElement} itemSheetHtml
 * @param {Element?} child
 * @param {ItemPF?} item
 * @param {boolean} canEdit
 * @param {InputType?} [inputType]
*/
const addNodeToRollBonus = (itemSheetHtml, child, item, canEdit, inputType) => {
    const flagsContainer = itemSheetHtml.querySelector('.tab[data-tab="advanced"] .tags')
        || itemSheetHtml.querySelector('.tab[data-tab="advanced"] .flags');
    if (!flagsContainer || !item) {
        return;
    }

    /** @param {Element} elem */
    const addSettingsHandler = (elem) => {
        const settings = elem.querySelectorAll(`.settings`);
        settings.forEach((s) => {
            if (canEdit) {
                s?.addEventListener('click', (event) => {
                    event.preventDefault();
                    showBonusPicker({ item });
                });
            }
            else if (s) {
                // @ts-ignore
                s.hidden = true;
                // @ts-ignore
                s.style.display = 'none';
            }
        });

        const diceIcon = elem.querySelector('.form-header a:has(i.fas.fa-dice-d20');
        diceIcon?.addEventListener('click', (event) => {
            event.preventDefault();
            openDocumenation();
        });
    }

    let section = itemSheetHtml.querySelector(bonusSectionSelector);
    if (!section) {
        section = createTemplate(templates.rollBonusesContainer);
        addSettingsHandler(section);
        addTagNameField(section, item, canEdit);
        flagsContainer.before(section);
    }

    if (!child) {
        return;
    }

    const container = section.querySelector(containerSelector);
    if (!container) return;

    let bonusContainer = null;
    if (inputType && item) {
        let bonusContainer = container.querySelector(`.${inputType}`);
        if (!bonusContainer) {
            bonusContainer = document.createElement('div');
            bonusContainer.classList.add(inputType);
            const header = document.createElement('h2');
            header.innerText = localize(`bonus-header-labels.${inputType}`);
            header.classList.add('bonus-header');

            if (inputType === 'target') {
                const headerContainer = document.createElement('div');
                headerContainer.classList.add('target-header');
                headerContainer.appendChild(header);
                bonusContainer.append(headerContainer);
            }
            else {
                bonusContainer.appendChild(header);
            }

            container.appendChild(bonusContainer);
        }
        // if target header already exists, then add target all/any toggle because this is the second target on it
        else if (inputType === 'target') {
            const hasToggle = !!bonusContainer.querySelector('.target-toggle');
            const targetsOnItem = item[MODULE_NAME].targets.length;
            if (!hasToggle && targetsOnItem >= 2) {
                const headerContainer = bonusContainer.querySelector('.target-header');
                if (headerContainer) {
                    const toggle = createTemplate(
                        templates.targetHeaderToggle,
                        {
                            readonly: !canEdit,
                            current: item.getFlag(MODULE_NAME, 'target-toggle') || 'all',
                        },
                    );
                    headerContainer.appendChild(toggle);
                }
            }
        }
    }

    const button = /** @type {HTMLElement} */ (child.querySelector('[data-journal]'));
    button?.addEventListener(
        'click',
        async (event) => {
            event.preventDefault();
            await handleJournalClick(button);
        },
    );
    addSettingsHandler(child);

    (bonusContainer ?? container).appendChild(child);
}

export { addNodeToRollBonus };

api.inputs.addNodeToRollBonus = addNodeToRollBonus;
