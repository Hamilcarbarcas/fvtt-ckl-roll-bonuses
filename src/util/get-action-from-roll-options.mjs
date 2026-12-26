/**
 * The action behind the chat card a roll was started from. PF1 gives the card as `messageId` from the right-click menu
 * and as `reference` (a uuid) from the card's own button.
 *
 * @param {{ messageId?: string, reference?: string }} rollOptions
 * @returns {ItemAction | undefined}
 */
export const getActionFromRollOptions = ({ messageId, reference }) => {
    const message = messageId
        ? game.messages.get(messageId)
        : reference?.startsWith('ChatMessage.') && fromUuidSync(reference);
    return (message || undefined)?.actionSource;
};
