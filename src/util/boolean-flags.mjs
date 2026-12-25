/**
 * PF1 v12 keeps an item's boolean flags as a Set, and an update replaces the whole set. So any write has to
 * carry the flags the item already has.
 *
 * @param {ItemPF} item
 * @param {...string} keys - Flags to add
 * @returns {string[]} The value for `system.flags.boolean`
 */
export const withBooleanFlags = (item, ...keys) => [...new Set([...(item.system.flags?.boolean ?? []), ...keys])];

/**
 * @param {ItemPF} item
 * @param {...string} keys - Flags to remove
 * @returns {string[]} The value for `system.flags.boolean`
 */
export const withoutBooleanFlags = (item, ...keys) => withBooleanFlags(item).filter((key) => !keys.includes(key));
