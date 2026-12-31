import {
	BlockControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { cloneBlock, createBlock } from '@wordpress/blocks';
import {
	MenuGroup,
	MenuItem,
	ToolbarDropdownMenu,
} from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { __, sprintf } from '@wordpress/i18n';

import { countStages, MAX_STAGES, MIN_STAGES } from './stage-count';

// Keep stage count controls accessible from the block toolbar while leaving
// inner blocks unlocked so Gutenberg's List View drag-and-drop works normally.
export default function StageMenu( { parentId, stages, index } ) {
	const { replaceInnerBlocks, selectBlock } = useDispatch( blockEditorStore );
	const activeStage = stages[ index ];
	const stepNumber = String( index + 1 ).padStart( 2, '0' );
	const count = countStages( stages );
	const canAdd = count < MAX_STAGES;
	const canRemove =
		count > MIN_STAGES &&
		activeStage?.name === 'meh/journey-stage' &&
		! activeStage.attributes.lock?.remove;

	function addStage( duplicate = false ) {
		if ( ! canAdd ) {
			return;
		}
		const stage = duplicate
			? cloneBlock( activeStage )
			: createBlock( 'meh/journey-stage' );
		const next = [ ...stages ];
		next.splice( duplicate ? index + 1 : stages.length, 0, stage );
		replaceInnerBlocks( parentId, next );
		selectBlock( stage.clientId );
	}

	function removeStage() {
		if ( ! canRemove ) {
			return;
		}
		const next = stages.filter(
			( item ) => item.clientId !== activeStage.clientId
		);
		replaceInnerBlocks( parentId, next );
		selectBlock( next[ Math.min( index, next.length - 1 ) ].clientId );
	}

	return (
		<BlockControls group="block">
			<ToolbarDropdownMenu
				icon={
					<svg
						viewBox="0 0 24 24"
						width="20"
						height="20"
						aria-hidden="true"
						focusable="false"
					>
						<path
							d="M4 6.5h2v2H4v-2Zm4 0h12v2H8v-2Zm-4 4.5h2v2H4v-2Zm4 0h12v2H8v-2Zm-4 4.5h2v2H4v-2Zm4 0h12v2H8v-2Z"
							fill="currentColor"
						/>
					</svg>
				}
				text={ __( 'Stages', 'customer-journey-stepper' ) }
				label={ __( 'Stages', 'customer-journey-stepper' ) }
			>
				{ ( { onClose } ) => (
					<MenuGroup
						label={ sprintf(
							/* translators: 1: current count, 2: maximum count. */
							__(
								'%1$d of %2$d stages',
								'customer-journey-stepper'
							),
							count,
							MAX_STAGES
						) }
					>
						<MenuItem
							disabled={ ! canAdd }
							onClick={ () => {
								onClose();
								addStage();
							} }
						>
							{ __( 'Add stage', 'customer-journey-stepper' ) }
						</MenuItem>
						{ activeStage?.name === 'meh/journey-stage' && (
							<>
								<MenuItem
									disabled={ ! canAdd }
									onClick={ () => {
										onClose();
										addStage( true );
									} }
								>
									{ sprintf(
										/* translators: %s: stage number. */
										__(
											'Duplicate stage %s',
											'customer-journey-stepper'
										),
										stepNumber
									) }
								</MenuItem>
								<MenuItem
									isDestructive
									disabled={ ! canRemove }
									onClick={ () => {
										onClose();
										removeStage();
									} }
								>
									{ sprintf(
										/* translators: %s: stage number. */
										__(
											'Remove stage %s',
											'customer-journey-stepper'
										),
										stepNumber
									) }
								</MenuItem>
							</>
						) }
					</MenuGroup>
				) }
			</ToolbarDropdownMenu>
		</BlockControls>
	);
}
