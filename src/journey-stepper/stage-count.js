import { _n, sprintf } from '@wordpress/i18n';

export const MIN_STAGES = 3;
export const MAX_STAGES = 6;

// Match the renderer even when Code editor content contains other block types.
export function countStages( children ) {
	return children.filter( ( child ) => child.name === 'meh/journey-stage' )
		.length;
}

export function stageCountError( count ) {
	if ( count < MIN_STAGES ) {
		const missing = MIN_STAGES - count;
		return sprintf(
			/* translators: %d: number of additional stages required. */
			_n(
				'Customer Journey Stepper needs at least 3 stages. Add %d more stage before publishing or updating.',
				'Customer Journey Stepper needs at least 3 stages. Add %d more stages before publishing or updating.',
				missing,
				'customer-journey-stepper'
			),
			missing
		);
	}

	if ( count > MAX_STAGES ) {
		const excess = count - MAX_STAGES;
		return sprintf(
			/* translators: %d: number of stages the editor needs to remove. */
			_n(
				'Customer Journey Stepper supports up to 6 stages. Remove %d stage before publishing or updating.',
				'Customer Journey Stepper supports up to 6 stages. Remove %d stages before publishing or updating.',
				excess,
				'customer-journey-stepper'
			),
			excess
		);
	}

	return '';
}
