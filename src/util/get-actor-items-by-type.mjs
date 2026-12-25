/**
 * @template {ItemType} T
 * @param {ActorPF | null | undefined} actor
 * @param {...T} types
 * @returns {Extract<Item, { type: T }>[]}
 */
export const getActorItemsByTypes = (actor, ...types) => {
    if (!actor) return [];
    const { itemTypes } = actor;

    // Packed items are ordinary actor items, so itemTypes already holds them.
    // @ts-expect-error
    return types.flatMap((t) => itemTypes[t]);
}
