import {
	BlockControls,
	HeadingLevelDropdown,
	InspectorControls,
	MediaUpload,
	MediaUploadCheck,
	RichText,
	store as blockEditorStore,
	useBlockEditingMode,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import {
	Button,
	Notice,
	PanelBody,
	RangeControl,
	ToggleControl,
} from '@wordpress/components';
import { createBlock, cloneBlock } from '@wordpress/blocks';
import { store as coreStore } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { StepperEditorContext } from './context';

const ALLOWED_BLOCKS = [ 'meh/journey-stage' ];
const MIN_STAGES = 3;
const MAX_STAGES = 6;

const DEFAULT_TEMPLATE = [
	[
		'meh/journey-stage',
		{
			label: __(
				'Capture and enrich signals',
				'customer-journey-stepper'
			),
			description: __(
				'Connect account, onboarding, and product activity from one integration so every team works from the same live picture.',
				'customer-journey-stepper'
			),
		},
	],
	[
		'meh/journey-stage',
		{
			label: __( 'Evaluate in real time', 'customer-journey-stepper' ),
			description: __(
				'Score readiness and highlight friction automatically as customers move through workspace setup and first value.',
				'customer-journey-stepper'
			),
		},
	],
	[
		'meh/journey-stage',
		{
			label: __(
				'Route and automate next steps',
				'customer-journey-stepper'
			),
			description: __(
				'Trigger tailored checklists, owner alerts, and playbooks the moment an account qualifies or stalls.',
				'customer-journey-stepper'
			),
		},
	],
	[
		'meh/journey-stage',
		{
			label: __( 'Measure lasting outcomes', 'customer-journey-stepper' ),
			description: __(
				'Compare conversion speed and retention across cohorts so your team can continuously refine every milestone.',
				'customer-journey-stepper'
			),
		},
	],
];

export default function Edit( { attributes, setAttributes, clientId } ) {
	const {
		heading,
		headingLevel = 2,
		intro,
		autoplay = false,
		autoplayInterval = 5000,
	} = attributes;

	const [ activeIndex, setActiveIndex ] = useState( 0 );
	const mode = useBlockEditingMode();
	const { updateBlockAttributes, replaceInnerBlocks, selectBlock } =
		useDispatch( blockEditorStore );

	const { stages, selectedBlockClientId, parentLock } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );
			return {
				stages: editor.getBlocks( clientId ),
				parentLock: editor.getTemplateLock(
					editor.getBlockRootClientId( clientId )
				),
				selectedBlockClientId: editor.getSelectedBlockClientId(),
			};
		},
		[ clientId ]
	);

	const stageClientIds = useMemo(
		() => stages.map( ( stage ) => stage.clientId ),
		[ stages ]
	);

	// Keep preview synced when selecting a stage on the canvas or in List View.
	useEffect( () => {
		if ( ! selectedBlockClientId ) {
			return;
		}
		const selectedIndex = stageClientIds.indexOf( selectedBlockClientId );
		if ( selectedIndex !== -1 && selectedIndex !== activeIndex ) {
			setActiveIndex( selectedIndex );
		}
	}, [ selectedBlockClientId, stageClientIds, activeIndex ] );

	// Clamp activeIndex if stages are removed.
	useEffect( () => {
		if ( stages.length > 0 && activeIndex >= stages.length ) {
			setActiveIndex( stages.length - 1 );
		}
	}, [ stages.length, activeIndex ] );

	const safeActiveIndex =
		stages.length > 0 ? Math.min( activeIndex, stages.length - 1 ) : 0;
	const activeStage = stages[ safeActiveIndex ] || null;
	const activeMediaId = activeStage?.attributes?.mediaId || 0;
	const activeMediaAlt = activeStage?.attributes?.mediaAlt || '';

	const activeMedia = useSelect(
		( select ) => {
			if ( ! activeMediaId ) {
				return null;
			}
			return select( coreStore ).getMedia( activeMediaId, {
				context: 'view',
			} );
		},
		[ activeMediaId ]
	);

	const clampedHeadingLevel = [ 2, 3, 4 ].includes( headingLevel )
		? headingLevel
		: 2;
	const HeadingTag = `h${ clampedHeadingLevel }`;
	const stageHeadingTag = `h${ Math.min( 6, clampedHeadingLevel + 1 ) }`;

	const contextValue = useMemo(
		() => ( {
			activeIndex: safeActiveIndex,
			setActiveIndex,
			stageClientIds,
			stageHeadingTag,
		} ),
		[ safeActiveIndex, stageClientIds, stageHeadingTag ]
	);

	const blockProps = useBlockProps( {
		className: 'meh-stepper-editor',
	} );

	const innerBlocksProps = useInnerBlocksProps(
		{
			className: 'meh-stepper-editor__stages',
		},
		{
			allowedBlocks: ALLOWED_BLOCKS,
			template: DEFAULT_TEMPLATE,
			// Keep Gutenberg's movers. Route count changes through bounded actions
			// so paste, multi-delete and duplication cannot skip the limits.
			templateLock: parentLock ? undefined : 'insert',
			renderAppender: false,
		}
	);

	const canManage = mode === 'default' && ! parentLock;
	const canAdd = canManage && stages.length < MAX_STAGES;
	const canRemove =
		canManage &&
		stages.length > MIN_STAGES &&
		! activeStage?.attributes.lock?.remove;

	function addStage( duplicate = false ) {
		if ( ! canAdd ) {
			return;
		}
		const stage = duplicate
			? cloneBlock( activeStage )
			: createBlock( 'meh/journey-stage' );
		const next = [ ...stages ];
		next.splice(
			duplicate ? safeActiveIndex + 1 : stages.length,
			0,
			stage
		);
		replaceInnerBlocks( clientId, next );
		selectBlock( stage.clientId );
	}

	function removeStage() {
		if ( ! canRemove ) {
			return;
		}
		const next = stages.filter(
			( item ) => item.clientId !== activeStage.clientId
		);
		replaceInnerBlocks( clientId, next );
		selectBlock(
			next[ Math.min( safeActiveIndex, next.length - 1 ) ].clientId
		);
	}

	const activeMediaUrl =
		activeMedia?.media_details?.sizes?.large?.source_url ||
		activeMedia?.source_url ||
		'';
	const resolvedAlt = activeMediaAlt || activeMedia?.alt_text || '';
	const activeStepNumber = String( safeActiveIndex + 1 ).padStart( 2, '0' );

	const handleSelectActiveMedia = ( media ) => {
		if ( ! activeStage || ! media?.id ) {
			return;
		}
		updateBlockAttributes( activeStage.clientId, {
			mediaId: media.id,
		} );
	};

	const handleRemoveActiveMedia = () => {
		if ( ! activeStage ) {
			return;
		}
		updateBlockAttributes( activeStage.clientId, {
			mediaId: 0,
			mediaAlt: '',
		} );
	};

	return (
		<>
			<BlockControls group="block">
				<HeadingLevelDropdown
					value={ clampedHeadingLevel }
					options={ [ 2, 3, 4 ] }
					onChange={ ( nextLevel ) =>
						setAttributes( { headingLevel: nextLevel } )
					}
				/>
			</BlockControls>

			{ mode === 'default' && (
				<InspectorControls>
					<PanelBody
						title={ __(
							'Autoplay settings',
							'customer-journey-stepper'
						) }
					>
						<ToggleControl
							label={ __(
								'Enable autoplay',
								'customer-journey-stepper'
							) }
							help={ __(
								'Advances stages automatically until a visitor interacts. Pauses on hover or focus and stays off when reduced motion is enabled.',
								'customer-journey-stepper'
							) }
							checked={ Boolean( autoplay ) }
							onChange={ ( value ) =>
								setAttributes( { autoplay: value } )
							}
							__nextHasNoMarginBottom
						/>

						{ autoplay && (
							<RangeControl
								label={ __(
									'Autoplay interval (ms)',
									'customer-journey-stepper'
								) }
								help={ __(
									'Time between automatic stage transitions (2,000–15,000 ms).',
									'customer-journey-stepper'
								) }
								value={ autoplayInterval }
								onChange={ ( value ) =>
									setAttributes( {
										autoplayInterval: value ?? 5000,
									} )
								}
								min={ 2000 }
								max={ 15000 }
								step={ 500 }
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						) }
					</PanelBody>
				</InspectorControls>
			) }

			<section { ...blockProps }>
				<div className="meh-stepper__inner">
					{ stages.length < MIN_STAGES && (
						<Notice
							status="warning"
							isDismissible={ false }
							className="meh-stepper-editor__notice"
						>
							{ sprintf(
								/* translators: %d: minimum number of journey stages */
								__(
									'Customer Journey Stepper requires at least %d stages. Add more stages below.',
									'customer-journey-stepper'
								),
								MIN_STAGES
							) }
						</Notice>
					) }

					{ stages.length > MAX_STAGES && (
						<Notice
							status="warning"
							isDismissible={ false }
							className="meh-stepper-editor__notice"
						>
							{ sprintf(
								/* translators: %d: maximum number of journey stages */
								__(
									'Only the first %d stages will be rendered on the front end.',
									'customer-journey-stepper'
								),
								MAX_STAGES
							) }
						</Notice>
					) }

					<header className="meh-stepper__header">
						<RichText
							tagName={ HeadingTag }
							className="meh-stepper__heading"
							aria-label={ __(
								'Section heading',
								'customer-journey-stepper'
							) }
							value={ heading }
							onChange={ ( value ) =>
								setAttributes( { heading: value } )
							}
							placeholder={ __(
								'Add a section heading…',
								'customer-journey-stepper'
							) }
							allowedFormats={ [ 'core/bold', 'core/italic' ] }
						/>

						<RichText
							tagName="p"
							className="meh-stepper__intro"
							aria-label={ __(
								'Section introduction',
								'customer-journey-stepper'
							) }
							value={ intro }
							onChange={ ( value ) =>
								setAttributes( { intro: value } )
							}
							placeholder={ __(
								'Add a concise introduction explaining this journey…',
								'customer-journey-stepper'
							) }
							allowedFormats={ [
								'core/bold',
								'core/italic',
								'core/link',
							] }
						/>
					</header>

					<div className="meh-stepper-editor__grid">
						<StepperEditorContext.Provider value={ contextValue }>
							<div>
								<div { ...innerBlocksProps } />
								{ canManage && (
									<div className="meh-stepper-editor__actions">
										<Button
											variant="primary"
											disabled={ ! canAdd }
											onClick={ () => addStage() }
										>
											{ __(
												'Add stage',
												'customer-journey-stepper'
											) }
										</Button>
										<span aria-live="polite">
											{ sprintf(
												/* translators: 1: current count, 2: maximum count. */
												__(
													'%1$d of %2$d stages',
													'customer-journey-stepper'
												),
												stages.length,
												MAX_STAGES
											) }
										</span>
										{ activeStage && (
											<>
												<Button
													variant="secondary"
													disabled={ ! canAdd }
													onClick={ () =>
														addStage( true )
													}
												>
													{ sprintf(
														/* translators: %s: stage number. */
														__(
															'Duplicate stage %s',
															'customer-journey-stepper'
														),
														activeStepNumber
													) }
												</Button>
												<Button
													variant="tertiary"
													isDestructive
													disabled={ ! canRemove }
													onClick={ removeStage }
												>
													{ sprintf(
														/* translators: %s: stage number. */
														__(
															'Remove stage %s',
															'customer-journey-stepper'
														),
														activeStepNumber
													) }
												</Button>
											</>
										) }
									</div>
								) }
							</div>
						</StepperEditorContext.Provider>

						<div className="meh-stepper-editor__media-column">
							<div className="meh-stepper__media is-active">
								{ activeMediaUrl ? (
									<img
										src={ activeMediaUrl }
										alt={ resolvedAlt }
									/>
								) : (
									<div className="meh-stepper__media-placeholder">
										<span className="meh-stepper__media-placeholder-badge">
											{ sprintf(
												/* translators: %s: two-digit stage number such as 01 */
												__(
													'Stage %s visual',
													'customer-journey-stepper'
												),
												activeStepNumber
											) }
										</span>
										<p className="meh-stepper__media-placeholder-text">
											{ __(
												'Choose an image to sync with this stage.',
												'customer-journey-stepper'
											) }
										</p>
									</div>
								) }
							</div>

							{ activeStage && (
								<div className="meh-stepper-editor__media-actions">
									<MediaUploadCheck>
										<MediaUpload
											onSelect={ handleSelectActiveMedia }
											allowedTypes={ [ 'image' ] }
											value={ activeMediaId }
											render={ ( { open } ) => (
												<Button
													variant="secondary"
													onClick={ open }
												>
													{ activeMediaId
														? sprintf(
																/* translators: %s: two-digit stage number such as 01 */
																__(
																	'Replace Stage %s image',
																	'customer-journey-stepper'
																),
																activeStepNumber
															)
														: sprintf(
																/* translators: %s: two-digit stage number such as 01 */
																__(
																	'Select Stage %s image',
																	'customer-journey-stepper'
																),
																activeStepNumber
															) }
												</Button>
											) }
										/>
									</MediaUploadCheck>

									{ activeMediaId > 0 && (
										<Button
											variant="tertiary"
											isDestructive
											onClick={ handleRemoveActiveMedia }
										>
											{ __(
												'Remove image',
												'customer-journey-stepper'
											) }
										</Button>
									) }
								</div>
							) }
						</div>
					</div>
				</div>
			</section>
		</>
	);
}
