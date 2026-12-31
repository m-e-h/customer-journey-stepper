import {
	AlignmentControl,
	BlockControls,
	HeadingLevelDropdown,
	InspectorControls,
	RichText,
	store as blockEditorStore,
	useBlockEditingMode,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import {
	Notice,
	PanelBody,
	RangeControl,
	Slot,
	ToggleControl,
} from '@wordpress/components';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { StepperEditorContext } from './context';
import StageMenu, { MIN_STAGES, MAX_STAGES } from './stage-menu';

const ALLOWED_BLOCKS = [ 'meh/journey-stage' ];

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const {
		heading,
		headingLevel = 2,
		headerAlign = '',
		intro,
		autoplay = false,
		autoplayInterval = 5000,
	} = attributes;

	const [ activeIndex, setActiveIndex ] = useState( 0 );
	const mode = useBlockEditingMode();
	const registry = useRegistry();
	const hasCountLockRef = useRef( false );
	const { replaceInnerBlocks, selectBlock } = useDispatch( blockEditorStore );

	const { stages, selectedBlockClientId, parentLock, isPreviewMode } =
		useSelect(
			( select ) => {
				const editor = select( blockEditorStore );
				return {
					stages: editor.getBlocks( clientId ),
					parentLock: editor.getTemplateLock(
						editor.getBlockRootClientId( clientId )
					),
					selectedBlockClientId: editor.getSelectedBlockClientId(),
					isPreviewMode: Boolean(
						editor.getSettings()?.isPreviewMode
					),
				};
			},
			[ clientId ]
		);

	const stageClientIds = useMemo(
		() => stages.map( ( stage ) => stage.clientId ),
		[ stages ]
	);

	const selectedIndex = selectedBlockClientId
		? stageClientIds.indexOf( selectedBlockClientId )
		: -1;

	// Remember the last selected stage when focus moves outside the stage list.
	useEffect( () => {
		if ( selectedIndex !== -1 && selectedIndex !== activeIndex ) {
			setActiveIndex( selectedIndex );
		}
	}, [ selectedIndex, activeIndex ] );

	// Clamp activeIndex if stages are removed.
	useEffect( () => {
		if ( stages.length > 0 && activeIndex >= stages.length ) {
			setActiveIndex( stages.length - 1 );
		}
	}, [ stages.length, activeIndex ] );

	// Derive the active stage synchronously when a stage is selected so the
	// previous description closes in the exact same render the new one opens.
	const rawActiveIndex = selectedIndex !== -1 ? selectedIndex : activeIndex;
	const safeActiveIndex =
		stages.length > 0 ? Math.min( rawActiveIndex, stages.length - 1 ) : 0;
	const clampedHeadingLevel = [ 2, 3, 4 ].includes( headingLevel )
		? headingLevel
		: 2;
	const HeadingTag = `h${ clampedHeadingLevel }`;
	const stageHeadingTag = `h${ Math.min( 6, clampedHeadingLevel + 1 ) }`;

	const canManage = mode === 'default' && ! parentLock;
	const canAddStage = canManage && stages.length < MAX_STAGES;
	const missingStages = Math.max( 0, MIN_STAGES - stages.length );
	const excessStages = Math.max( 0, stages.length - MAX_STAGES );
	const lockKey = `meh-journey-stepper-count-${ clientId }`;

	let countError = '';
	if ( missingStages > 0 ) {
		countError = sprintf(
			/* translators: 1: minimum stage count, 2: number of stages still needed. */
			_n(
				'Customer Journey Stepper requires at least %1$d stages. Add %2$d more stage before saving.',
				'Customer Journey Stepper requires at least %1$d stages. Add %2$d more stages before saving.',
				missingStages,
				'customer-journey-stepper'
			),
			MIN_STAGES,
			missingStages
		);
	} else if ( excessStages > 0 ) {
		countError = sprintf(
			/* translators: 1: maximum stage count, 2: number of extra stages to remove. */
			_n(
				'Customer Journey Stepper supports at most %1$d stages. Remove %2$d extra stage before saving.',
				'Customer Journey Stepper supports at most %1$d stages. Remove %2$d extra stages before saving.',
				excessStages,
				'customer-journey-stepper'
			),
			MAX_STAGES,
			excessStages
		);
	}

	// Keep List View reordering unlocked while preventing out-of-bounds
	// stage counts created via native Duplicate/Delete from being saved.
	useEffect( () => {
		if ( isPreviewMode ) {
			return;
		}
		const editor = registry.dispatch( 'core/editor' );
		const notices = registry.dispatch( 'core/notices' );

		if ( countError ) {
			hasCountLockRef.current = true;
			editor?.lockPostSaving?.( lockKey );
			notices?.createErrorNotice?.( countError, {
				id: lockKey,
				isDismissible: false,
				actions: [
					{
						label: __(
							'Select stepper',
							'customer-journey-stepper'
						),
						onClick: () => selectBlock( clientId ),
					},
				],
			} );
		} else if ( hasCountLockRef.current ) {
			hasCountLockRef.current = false;
			editor?.unlockPostSaving?.( lockKey );
			notices?.removeNotice?.( lockKey );
		}
	}, [
		countError,
		isPreviewMode,
		lockKey,
		clientId,
		registry,
		selectBlock,
	] );

	useEffect( () => {
		return () => {
			if ( hasCountLockRef.current ) {
				hasCountLockRef.current = false;
				registry
					.dispatch( 'core/editor' )
					?.unlockPostSaving?.( lockKey );
				registry.dispatch( 'core/notices' )?.removeNotice?.( lockKey );
			}
		};
	}, [ lockKey, registry ] );

	function appendStage() {
		if ( ! canAddStage ) {
			return;
		}
		const stage = createBlock( 'meh/journey-stage' );
		replaceInnerBlocks( clientId, [ ...stages, stage ] );
		selectBlock( stage.clientId );
	}

	function trimStages() {
		if ( ! canManage || stages.length <= MAX_STAGES ) {
			return;
		}
		const kept = stages.slice( 0, MAX_STAGES );
		replaceInnerBlocks( clientId, kept );
		selectBlock( kept[ kept.length - 1 ].clientId );
	}

	let noticeActions;
	if ( canManage && countError ) {
		if ( missingStages > 0 ) {
			noticeActions = [
				{
					label: __( 'Add stage', 'customer-journey-stepper' ),
					onClick: appendStage,
					variant: 'secondary',
				},
			];
		} else {
			noticeActions = [
				{
					label:
						excessStages === 1
							? __(
									'Remove extra stage',
									'customer-journey-stepper'
								)
							: __(
									'Remove extra stages',
									'customer-journey-stepper'
								),
					onClick: trimStages,
					variant: 'secondary',
				},
			];
		}
	}
	const contextValue = useMemo(
		() => ( {
			activeIndex: safeActiveIndex,
			setActiveIndex,
			stageClientIds,
			stageHeadingTag,
			// Each stepper gets its own destination for the active stage's image.
			mediaSlot: 'meh/journey-stepper/media/' + clientId,
			// Render the same menu in the selected block's toolbar.
			stageMenu: canManage && (
				<StageMenu
					parentId={ clientId }
					stages={ stages }
					index={ safeActiveIndex }
				/>
			),
		} ),
		[
			safeActiveIndex,
			stageClientIds,
			stageHeadingTag,
			canManage,
			clientId,
			stages,
		]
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
			// Like core Tabs, anchor child toolbars to the whole block so
			// they don't cover the preceding stage's preview button.
			__experimentalCaptureToolbars: true,
			renderAppender: false,
		}
	);

	const headerClassName = [ 'left', 'center', 'right' ].includes(
		headerAlign
	)
		? `meh-stepper__header has-text-align-${ headerAlign }`
		: 'meh-stepper__header';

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
				{ mode === 'default' && (
					<AlignmentControl
						value={ headerAlign }
						onChange={ ( nextAlign ) =>
							setAttributes( {
								headerAlign: nextAlign || '',
							} )
						}
					/>
				) }
			</BlockControls>
			{ isSelected && contextValue.stageMenu }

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
								'Advances stages automatically on wide layouts until a visitor interacts. Pauses on hover or focus and stays off on narrow screens or when reduced motion is enabled.',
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
									'Autoplay interval (seconds)',
									'customer-journey-stepper'
								) }
								help={ __(
									'Time between automatic stage transitions (2–15 seconds).',
									'customer-journey-stepper'
								) }
								value={
									Math.round(
										( autoplayInterval / 1000 ) * 10
									) / 10
								}
								onChange={ ( seconds ) =>
									setAttributes( {
										autoplayInterval: Math.round(
											( seconds ?? 5 ) * 1000
										),
									} )
								}
								min={ 2 }
								max={ 15 }
								step={ 0.5 }
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						) }
					</PanelBody>
				</InspectorControls>
			) }

			<section { ...blockProps }>
				<div className="meh-stepper__inner">
					{ countError && (
						<Notice
							status="error"
							isDismissible={ false }
							className="meh-stepper-editor__notice"
							actions={ noticeActions }
						>
							{ countError }
						</Notice>
					) }

					<header className={ headerClassName }>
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
						<div className="meh-stepper-editor__stages-column">
							<StepperEditorContext.Provider
								value={ contextValue }
							>
								<div { ...innerBlocksProps } />
							</StepperEditorContext.Provider>

							{ canAddStage && (
								<button
									type="button"
									className="meh-stepper-editor__add-stage"
									onClick={ appendStage }
								>
									<span
										className="meh-stepper-editor__add-icon"
										aria-hidden="true"
									>
										+
									</span>
									<span>
										{ sprintf(
											/* translators: 1: current stage count, 2: maximum stage count. */
											__(
												'Add stage (%1$d of %2$d)',
												'customer-journey-stepper'
											),
											stages.length,
											MAX_STAGES
										) }
									</span>
								</button>
							) }
						</div>

						<Slot
							name={ contextValue.mediaSlot }
							className="meh-stepper-editor__media-column"
							bubblesVirtually
						/>
					</div>
				</div>
			</section>
		</>
	);
}
