/**
 * @param {Nullable<ActorPF>} actor
 * @param {SkillId} id
 * @param {'name' | 'fullName'} [nameProp]
 * @returns {string}
 */
export const getSkillName = (actor, id, nameProp = 'name') => actor?.getSkillInfo(id)?.[nameProp] ?? pf1.utils.packs.skills?.[id]?.fullName ?? id;
