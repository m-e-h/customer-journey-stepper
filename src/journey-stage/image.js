/**
 * Both the stage toolbar and the parent preview edit the same attachment.
 * An override belongs to the selected image, not its position in the list.
 * @param {number} previousId
 * @param {number} nextId
 */
export function imageChange( previousId, nextId = 0 ) {
	if ( previousId === nextId ) {
		return {};
	}

	return { mediaId: nextId, mediaAlt: '', isDecorative: false };
}
