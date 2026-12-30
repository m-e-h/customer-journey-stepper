<?php
/**
 * Starter block pattern for the Customer Journey Stepper block.
 *
 * Unsynced pattern with four realistic pre-populated stages so authors never
 * start from an empty canvas.
 *
 * @package CustomerJourneyStepper
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

return ( static function () {
	$heading = __( 'Turn first-time visitors into loyal advocates', 'customer-journey-stepper' );
	$intro   = __( 'Walk prospects through every milestone of your onboarding experience with clear context and synced visuals.', 'customer-journey-stepper' );

	$stages = array(
		array(
			'label'       => __( 'Capture and enrich signals', 'customer-journey-stepper' ),
			'description' => __( 'Connect signup, billing, and product events in minutes so every team shares a single accurate timeline.', 'customer-journey-stepper' ),
		),
		array(
			'label'       => __( 'Evaluate readiness in real time', 'customer-journey-stepper' ),
			'description' => __( 'Score activation milestones automatically and spot accounts that need guidance before momentum drops.', 'customer-journey-stepper' ),
		),
		array(
			'label'       => __( 'Automate tailored next steps', 'customer-journey-stepper' ),
			'description' => __( 'Launch targeted checklists, owner alerts, and follow-ups the instant an account reaches a key checkpoint.', 'customer-journey-stepper' ),
		),
		array(
			'label'       => __( 'Measure lasting retention', 'customer-journey-stepper' ),
			'description' => __( 'Track conversion speed and expansion across cohorts to refine each stage with real customer evidence.', 'customer-journey-stepper' ),
		),
	);

	$inner_blocks = '';
	foreach ( $stages as $stage ) {
		$inner_blocks .= sprintf(
			"<!-- wp:meh/journey-stage %s /-->\n",
			wp_json_encode( $stage )
		);
	}

	$parent_attrs = wp_json_encode(
		array(
			'align'     => 'full',
			'heading'   => $heading,
			'intro'     => $intro,
			'className' => 'is-style-dark',
		)
	);

	$content = sprintf(
		"<!-- wp:meh/journey-stepper %s -->\n%s<!-- /wp:meh/journey-stepper -->",
		$parent_attrs,
		$inner_blocks
	);

	return array(
		'title'       => __( 'Customer Journey Stepper (4 Stages)', 'customer-journey-stepper' ),
		'description' => __( 'Full-width interactive four-stage customer journey section with heading, intro, and synced visual panel.', 'customer-journey-stepper' ),
		'categories'  => array( 'featured' ),
		'keywords'    => array( 'journey', 'stepper', 'stages', 'onboarding', 'timeline' ),
		'blockTypes'  => array( 'meh/journey-stepper' ),
		'content'     => $content,
	);
} )();
