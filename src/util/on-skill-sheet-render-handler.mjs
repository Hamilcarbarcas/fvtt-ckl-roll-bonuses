import { api } from './api.mjs';
import { getFlaggedSkillIdsBySourceFromActor } from './get-skills.mjs';

/**
 * @param {object} args
 * @param {(actor: ActorPF, flag: string, skillKey?: string) => { source: ItemPF, ids: string[]}[]} [args.getSkillIds]
 * @param {string} args.key
 * @param {string} [args.skillKey]
 * @param {(id: SkillId, listItem: HTMLElement ) => void} [args.rowCallback]
 * @param {object} [tooltip]
 * @param {(actor: ActorPF, skillId: SkillId, source: ItemPF) => string} tooltip.getText
 * @param {(actor: ActorPF, skillId: SkillId, source: ItemPF) => string[]} tooltip.classes
 * @param {(actor: ActorPF, skillId: SkillId, source: ItemPF) => void} [tooltip.onClick]
 */
export const onSkillSheetRender = ({
    key,
    getSkillIds = getFlaggedSkillIdsBySourceFromActor,
    skillKey = undefined,
    rowCallback = undefined
}, tooltip) => {
    Hooks.on('renderActorSheetPF', (
        /** @type {{ actor: ActorPF }} */ { actor },
        /** @type {HTMLElement} */ html,
    ) => {
        const sourceItems = getSkillIds(actor, key, skillKey);

        if (!sourceItems?.length) return;

        html.querySelectorAll('.tab.skills [data-skill]:has(.skill-name)').forEach((li) => {
            const skillId = li.dataset.skill;
            if (!skillId) return;
            // The sheet redraws in parts: skip rows this handler already marked.
            const mark = `ckl-${key}`;
            if (li.classList.contains(mark)) return;
            li.classList.add(mark);
            const sources = sourceItems.filter((source) => source.ids.includes(skillId)).map(x => x.source);
            if (!sources.length) return;

            if (tooltip) {
                sources.forEach(source => {
                    const icon = createSkillIcon(
                        tooltip.getText(actor, skillId, source),
                        tooltip.classes(actor, skillId, source),
                        source,
                    );

                    if (tooltip.onClick) {
                        icon.addEventListener(
                            'click',
                            () => tooltip.onClick?.(actor, skillId, source),
                        );
                    }

                    const name = li.querySelector('.skill-name');
                    name?.appendChild(icon);
                });
            }

            rowCallback?.(skillId, li);
        });
    });
}

/**
 * @param {string} toolTip
 * @param {string[]} classes
 * @param {ItemPF} source
 * @returns {HTMLElement}
 */
const createSkillIcon = (toolTip, classes, source) => {
    const icon = document.createElement('a');
    icon.classList.add(...classes);

    icon.setAttribute('data-tooltip', toolTip);
    icon.setAttribute('data-tooltip-direction', 'UP');
    icon.addEventListener('contextmenu', () => source.sheet.render(true));

    return icon;
}

api.utils.onSkillSheetRender = onSkillSheetRender;
