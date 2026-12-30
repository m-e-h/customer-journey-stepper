import {
	BlockControls,
	BlockIcon,
	MediaPlaceholder,
	MediaReplaceFlow,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { getBlockType } from '@wordpress/blocks';
import { Fill, Spinner } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';

const IMAGE_TYPES = [ 'image' ];

export default function StageImage( {
	slot,
	clientId,
	stepNumber,
	mediaId,
	loading,
	url,
	alt,
	setAttributes,
} ) {
	const { selectBlock } = useDispatch( blockEditorStore );
	const { getBlockRootClientId, getSelectedBlockClientId } =
		useSelect( blockEditorStore );
	const { createErrorNotice } = useDispatch( noticesStore );
	const [ uploading, setUploading ] = useState( false );
	const imageIcon = getBlockType( 'core/image' )?.icon;

	// Image overrides belong to the attachment, even if the stage moves.
	function changeImage( id ) {
		if ( id !== mediaId ) {
			setAttributes( { mediaId: id, mediaAlt: '', isDecorative: false } );
		}
	}

	function onSelect( media ) {
		// Core can supply a temporary blob before the upload has an ID.
		if ( ! media?.id ) {
			return;
		}

		setUploading( false );
		changeImage( media.id );
		// The placeholder selects its parent. Return to this stage for alt
		// text, unless the editor moved on while the upload was in flight.
		if ( getSelectedBlockClientId() === getBlockRootClientId( clientId ) ) {
			selectBlock( clientId );
		}
	}

	function onError( message ) {
		setUploading( false );
		createErrorNotice( message, { type: 'snackbar' } );
	}

	return (
		<>
			<BlockControls group="other">
				<MediaReplaceFlow
					mediaId={ mediaId }
					mediaURL={ url }
					allowedTypes={ IMAGE_TYPES }
					accept="image/*"
					onSelect={ onSelect }
					onFilesUpload={ () => setUploading( true ) }
					onError={ onError }
					onReset={ () => changeImage( 0 ) }
					name={
						url
							? __( 'Replace image', 'customer-journey-stepper' )
							: __( 'Add image', 'customer-journey-stepper' )
					}
				/>
			</BlockControls>
			<Fill name={ slot }>
				{ url && (
					<button
						type="button"
						className="meh-stepper__media is-active"
						aria-label={ sprintf(
							/* translators: %s: two-digit stage number such as 01. */
							__(
								'Edit stage %s image',
								'customer-journey-stepper'
							),
							stepNumber
						) }
						onClick={ () => selectBlock( clientId ) }
					>
						<img src={ url } alt={ alt } />
					</button>
				) }
				{ uploading || loading ? (
					<Spinner />
				) : (
					<MediaPlaceholder
						icon={ imageIcon && <BlockIcon icon={ imageIcon } /> }
						labels={ {
							title: sprintf(
								/* translators: %s: two-digit stage number such as 01. */
								__(
									'Stage %s image',
									'customer-journey-stepper'
								),
								stepNumber
							),
						} }
						allowedTypes={ IMAGE_TYPES }
						accept="image/*"
						disableMediaButtons={ !! url }
						onSelect={ onSelect }
						onFilesPreUpload={ () => setUploading( true ) }
						onError={ onError }
					/>
				) }
			</Fill>
		</>
	);
}
