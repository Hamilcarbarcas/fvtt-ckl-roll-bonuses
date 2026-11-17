// LOCAL CHANGE #16 (see LOCAL-CHANGES.md): positional checks on a client without a canvas.
//
// party-tablets runs player tablets with no canvas: TokenDocument#object is null and no scene is
// "viewed", so every positional check found no tokens. These fall back to party-tablets' document-backed
// token stand-ins and its scene, and only when there is no canvas; with a canvas they are unchanged.

/**
 * The token placeable for a TokenDocument, or on a client without a canvas a stand-in with `document`,
 * `id`, `scene`, `actor` and `bounds` (all PositionalHelper and FlankHelper read).
 * @param {TokenDocument | null | undefined} doc
 * @returns {Token | null}
 */
export const tokenObject = (doc) => doc?.object
    ?? (canvas?.ready ? null : game.modules.get('party-tablets')?.api?.targets?.standIn?.(doc) ?? null);

/**
 * The viewed scene, or on a client without a canvas the scene party-tablets follows.
 * @returns {Scene | null}
 */
export const viewedScene = () => game.scenes.viewed
    ?? (canvas?.ready ? null : game.modules.get('party-tablets')?.api?.tabletScene?.() ?? null);
