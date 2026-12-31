import { store as blockEditorStore } from '@wordpress/block-editor';
import { useRegistry, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { registerPlugin } from '@wordpress/plugins';

import { countStages, stageCountError } from './stage-count';

const LOCK = 'meh-journey-stepper-count';

function findInvalidStepper( blocks ) {
	for ( const block of blocks ) {
		if ( block.name === 'meh/journey-stepper' ) {
			const message = stageCountError( countStages( block.innerBlocks ) );
			if ( message ) {
				return { message, clientId: block.clientId };
			}
		}
		if ( block.innerBlocks.length ) {
			const nested = findInvalidStepper( block.innerBlocks );
			if ( nested ) {
				return nested;
			}
		}
	}
}

// A document-level check survives switching away from the visual canvas.
// Only lock draft saves while the author is confirming publication.
// REST still validates saves when pre-publish checks are disabled.
function StageCountValidation() {
	const registry = useRegistry();
	const { message, clientId, lock } = useSelect( ( select ) => {
		const editor = select( 'core/editor' );
		if ( ! editor?.getCurrentPostId() ) {
			return {};
		}

		const isCode = editor.getEditorMode() === 'text';
		const canvas = select( blockEditorStore );
		// Avoid parsing unrelated posts or serializing visual edits on each keypress.
		if (
			isCode
				? ! editor
						.getEditedPostContent()
						.includes( 'wp:meh/journey-stepper' )
				: ! canvas.getBlocksByName( 'meh/journey-stepper' ).length
		) {
			return {};
		}

		const invalid = findInvalidStepper(
			isCode ? editor.getEditorBlocks() : canvas.getBlocks()
		);
		if ( ! invalid ) {
			return {};
		}
		const confirmingPublication =
			editor.isPublishSidebarOpened() &&
			!! editor.getCurrentPost()?._links?.[ 'wp:action-publish' ];
		return {
			message: invalid.message,
			clientId: isCode ? null : invalid.clientId,
			lock:
				confirmingPublication ||
				[ 'publish', 'private', 'future' ].includes(
					editor.getEditedPostAttribute( 'status' )
				),
		};
	}, [] );

	useEffect( () => {
		if ( ! message ) {
			return;
		}
		const editor = registry.dispatch( 'core/editor' );
		const notices = registry.dispatch( 'core/notices' );
		if ( lock ) {
			editor.lockPostSaving( LOCK );
		}
		notices.createErrorNotice( message, {
			id: LOCK,
			isDismissible: false,
			actions: clientId
				? [
						{
							label: __(
								'Select stepper',
								'customer-journey-stepper'
							),
							onClick: () =>
								registry
									.dispatch( blockEditorStore )
									.selectBlock( clientId ),
						},
					]
				: [],
		} );
		return () => {
			if ( lock ) {
				editor.unlockPostSaving( LOCK );
			}
			notices.removeNotice( LOCK );
		};
	}, [ registry, message, clientId, lock ] );

	return null;
}

registerPlugin( 'meh-journey-stepper-validation', {
	render: StageCountValidation,
} );
