import { registerBlockType } from '@wordpress/blocks';

import { __ } from '@wordpress/i18n';

import metadata from './block.json';
import Edit from './edit';
import save from './save';
import './validation';
import './style.scss';
import './editor.scss';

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

registerBlockType( metadata.name, {
	template: DEFAULT_TEMPLATE,
	// Scope the alignment to new inserts. Existing and constrained blocks keep their width.
	variations: [
		{
			name: 'full-width',
			isDefault: true,
			scope: [ 'inserter' ],
			attributes: { align: 'full' },
			innerBlocks: DEFAULT_TEMPLATE,
		},
	],
	edit: Edit,
	save,
} );
