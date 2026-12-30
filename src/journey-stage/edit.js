import {
	BlockControls,
	InspectorControls,
	MediaReplaceFlow,
	RichText,
	useBlockProps,
} from '@wordpress/block-editor';
import { PanelBody, TextareaControl } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useContext } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { StepperEditorContext } from '../journey-stepper/context';

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const { label, description, mediaId = 0, mediaAlt = '' } = attributes;

	const { activeIndex, setActiveIndex, stageClientIds, stageHeadingTag } =
		useContext( StepperEditorContext );

	const foundIndex = stageClientIds.indexOf( clientId );
	const index = foundIndex === -1 ? 0 : foundIndex;
	const isActive = index === activeIndex;
	const isComplete = index < activeIndex;
	const stepNumber = String( index + 1 ).padStart( 2, '0' );
	const StageHeadingTag = stageHeadingTag || 'h3';

	const media = useSelect(
		( select ) => {
			if ( ! mediaId ) {
				return null;
			}
			return select( coreStore ).getMedia( mediaId, {
				context: 'view',
			} );
		},
		[ mediaId ]
	);

	const mediaUrl =
		media?.media_details?.sizes?.large?.source_url ||
		media?.source_url ||
		'';
	const defaultAlt = media?.alt_text || '';

	let stateClass = 'is-upcoming';
	if ( isActive ) {
		stateClass = 'is-active';
	} else if ( isComplete ) {
		stateClass = 'is-complete';
	}

	const blockProps = useBlockProps( {
		className: `meh-stepper__stage ${ stateClass }`,
		onClick: () => setActiveIndex( index ),
	} );

	const handleSelectMedia = ( selectedMedia ) => {
		setAttributes( {
			mediaId: selectedMedia?.id || 0,
		} );
	};

	const handleResetMedia = () => {
		setAttributes( {
			mediaId: 0,
			mediaAlt: '',
		} );
	};

	return (
		<>
			<BlockControls group="other">
				<MediaReplaceFlow
					mediaId={ mediaId }
					mediaURL={ mediaUrl }
					allowedTypes={ [ 'image' ] }
					accept="image/*"
					onSelect={ handleSelectMedia }
					onReset={ handleResetMedia }
					name={
						mediaId
							? __( 'Replace image', 'customer-journey-stepper' )
							: __( 'Add image', 'customer-journey-stepper' )
					}
				/>
			</BlockControls>

			<InspectorControls>
				<PanelBody
					title={ __( 'Stage image', 'customer-journey-stepper' ) }
				>
					<TextareaControl
						label={ __(
							'Alternative text override',
							'customer-journey-stepper'
						) }
						help={
							defaultAlt
								? sprintf(
										/* translators: %s: default Media Library alt text */
										__(
											'Leave blank to use the Media Library alt text: “%s”.',
											'customer-journey-stepper'
										),
										defaultAlt
								  )
								: __(
										'Describe the purpose of the stage image. Leave empty if decorative.',
										'customer-journey-stepper'
								  )
						}
						value={ mediaAlt }
						placeholder={ defaultAlt }
						onChange={ ( value ) =>
							setAttributes( { mediaAlt: value } )
						}
						__nextHasNoMarginBottom
					/>
				</PanelBody>
			</InspectorControls>

			<div { ...blockProps }>
				<StageHeadingTag className="meh-stepper__stage-heading">
					<div className="meh-stepper__trigger meh-stepper-editor__trigger">
						<button
							type="button"
							className="meh-stepper__number meh-stepper-editor__number-btn"
							aria-pressed={ isActive }
							aria-label={ sprintf(
								/* translators: %s: two-digit stage number such as 01 */
								__(
									'Preview stage %s',
									'customer-journey-stepper'
								),
								stepNumber
							) }
							onClick={ ( event ) => {
								event.stopPropagation();
								setActiveIndex( index );
							} }
						>
							{ stepNumber }
						</button>

						<RichText
							tagName="span"
							className="meh-stepper__label"
							value={ label }
							onChange={ ( value ) =>
								setAttributes( { label: value } )
							}
							placeholder={ sprintf(
								/* translators: %s: two-digit stage number such as 01 */
								__(
									'Stage %s label…',
									'customer-journey-stepper'
								),
								stepNumber
							) }
							allowedFormats={ [ 'core/bold', 'core/italic' ] }
							withoutInteractiveFormatting
						/>
					</div>
				</StageHeadingTag>

				{ ( isActive || isSelected ) && (
					<div className="meh-stepper__description">
						<RichText
							tagName="p"
							value={ description }
							onChange={ ( value ) =>
								setAttributes( { description: value } )
							}
							placeholder={ __(
								'Describe what happens during this stage…',
								'customer-journey-stepper'
							) }
							allowedFormats={ [
								'core/bold',
								'core/italic',
								'core/link',
							] }
						/>
					</div>
				) }
			</div>
		</>
	);
}
