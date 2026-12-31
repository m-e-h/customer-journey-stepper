import {
	BlockControls,
	InspectorControls,
	RichText,
	store as blockEditorStore,
	useBlockProps,
} from '@wordpress/block-editor';
import {
	Dropdown,
	PanelBody,
	TextareaControl,
	ToggleControl,
	ToolbarButton,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import { useContext } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import StageImage from './image';
import { StepperEditorContext } from '../journey-stepper/context';

function ImageAccessibilityFields( {
	defaultAlt,
	isDecorative,
	mediaAlt,
	setAttributes,
} ) {
	return (
		<>
			<ToggleControl
				label={ __(
					'Mark image as decorative',
					'customer-journey-stepper'
				) }
				help={ __(
					'Hide this image from screen readers when the text already explains it.',
					'customer-journey-stepper'
				) }
				checked={ isDecorative }
				onChange={ ( value ) =>
					setAttributes( { isDecorative: value } )
				}
				__nextHasNoMarginBottom
			/>
			{ ! isDecorative && (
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
									'Describe what this image adds to the stage.',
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
			) }
		</>
	);
}

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const {
		label,
		description,
		mediaId = 0,
		mediaAlt = '',
		isDecorative = false,
	} = attributes;

	const {
		activeIndex,
		setActiveIndex,
		stageClientIds,
		stageHeadingTag,
		stageMenu,
		mediaSlot,
	} = useContext( StepperEditorContext );
	const { selectBlock } = useDispatch( blockEditorStore );

	const foundIndex = stageClientIds.indexOf( clientId );
	const index = foundIndex === -1 ? 0 : foundIndex;
	const isActive = index === activeIndex;
	const isComplete = index < activeIndex;
	const stepNumber = String( index + 1 ).padStart( 2, '0' );
	const StageHeadingTag = stageHeadingTag || 'h3';

	const { media, loading } = useSelect(
		( select ) => {
			if ( ! mediaId ) {
				return { media: null, loading: false };
			}
			const core = select( coreStore );
			const args = [
				'postType',
				'attachment',
				mediaId,
				{ context: 'view' },
			];
			const attachment = core.getEntityRecord( ...args );
			return {
				media: attachment,
				loading:
					! attachment &&
					! core.hasFinishedResolution( 'getEntityRecord', args ),
			};
		},
		[ mediaId ]
	);

	const mediaUrl =
		media?.media_type === 'image'
			? media.media_details?.sizes?.large?.source_url || media.source_url
			: '';
	const defaultAlt = media?.alt_text || '';
	const missing = [];
	if ( RichText.isEmpty( label ) ) {
		missing.push( __( 'label', 'customer-journey-stepper' ) );
	}
	if ( RichText.isEmpty( description ) ) {
		missing.push( __( 'description', 'customer-journey-stepper' ) );
	}
	if ( ! loading && ! mediaUrl ) {
		missing.push( __( 'image', 'customer-journey-stepper' ) );
	} else if (
		mediaUrl &&
		! isDecorative &&
		! ( mediaAlt.trim() || defaultAlt.trim() )
	) {
		missing.push(
			__( 'alt text or decorative setting', 'customer-journey-stepper' )
		);
	}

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

	return (
		<>
			{ isSelected && stageMenu }
			{ isActive && mediaSlot && (
				<StageImage
					slot={ mediaSlot }
					clientId={ clientId }
					stepNumber={ stepNumber }
					mediaId={ mediaId }
					url={ mediaUrl }
					loading={ loading }
					alt={ isDecorative ? '' : mediaAlt.trim() || defaultAlt }
					setAttributes={ setAttributes }
				/>
			) }

			{ isSelected && !! mediaId && (
				<>
					<BlockControls group="other">
						<Dropdown
							popoverProps={ { placement: 'bottom-start' } }
							renderToggle={ ( { isOpen, onToggle } ) => (
								<ToolbarButton
									aria-expanded={ isOpen }
									aria-haspopup="dialog"
									onClick={ onToggle }
								>
									{ __(
										'Alt text',
										'customer-journey-stepper'
									) }
								</ToolbarButton>
							) }
							renderContent={ () => (
								<div className="meh-stepper-editor__alt-fields">
									<ImageAccessibilityFields
										defaultAlt={ defaultAlt }
										isDecorative={ isDecorative }
										mediaAlt={ mediaAlt }
										setAttributes={ setAttributes }
									/>
								</div>
							) }
						/>
					</BlockControls>
					<InspectorControls group="content">
						<PanelBody
							title={ __(
								'Stage image',
								'customer-journey-stepper'
							) }
						>
							<ImageAccessibilityFields
								defaultAlt={ defaultAlt }
								isDecorative={ isDecorative }
								mediaAlt={ mediaAlt }
								setAttributes={ setAttributes }
							/>
						</PanelBody>
					</InspectorControls>
				</>
			) }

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
							onClick={ () => {
								setActiveIndex( index );
								selectBlock( clientId );
							} }
						>
							<span className="meh-stepper__number-digit">
								{ stepNumber }
							</span>
							<svg
								className="meh-stepper__check"
								viewBox="0 0 16 16"
								width="14"
								height="14"
								focusable="false"
								aria-hidden="true"
							>
								<path
									d="M3.25 8.5 6.5 11.75 12.75 4.5"
									fill="none"
									stroke="currentColor"
									strokeWidth="2.2"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</svg>
						</button>

						<RichText
							tagName="span"
							className="meh-stepper__label"
							aria-label={ sprintf(
								/* translators: %s: two-digit stage number such as 01 */
								__(
									'Stage %s label',
									'customer-journey-stepper'
								),
								stepNumber
							) }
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

				{ isActive && (
					<div className="meh-stepper__description">
						<RichText
							tagName="p"
							aria-label={ sprintf(
								/* translators: %s: two-digit stage number such as 01 */
								__(
									'Stage %s description',
									'customer-journey-stepper'
								),
								stepNumber
							) }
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
				{ missing.length > 0 && (
					<span className="meh-stepper-editor__missing">
						{ sprintf(
							/* translators: 1: stage number, 2: list of missing fields. */
							__(
								'Stage %1$s needs %2$s',
								'customer-journey-stepper'
							),
							stepNumber,
							missing.join( ', ' )
						) }
					</span>
				) }
			</div>
		</>
	);
}
