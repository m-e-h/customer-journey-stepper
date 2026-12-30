<?php
/**
 * Plugin Name:       Customer Journey Stepper
 * Description:       Interactive multi-stage customer journey stepper block built with native WordPress Block API v3 and the Interactivity API.
 * Version:           0.1.0
 * Requires at least: 6.8
 * Requires PHP:      7.4
 * Author:            Marty Helmick
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       customer-journey-stepper
 *
 * @package CustomerJourneyStepper
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Tracks rendered stepper instances within a single PHP request so only the
 * first stepper applies `fetchpriority="high"` to its initial stage image.
 *
 * @param bool $reset Whether to reset the counter (for automated tests).
 * @return int 1-based instance count for the current request (0 when reset).
 */
function meh_journey_stepper_next_instance_number( $reset = false ) {
	static $instance_count = 0;

	if ( $reset ) {
		$instance_count = 0;
		return 0;
	}

	++$instance_count;
	return $instance_count;
}

/**
 * Registers the Customer Journey Stepper parent and child blocks.
 *
 * Uses the WordPress 6.8+ metadata collection API when the generated manifest
 * is present, falling back cleanly to per-block registration otherwise.
 *
 * @return void
 */
function meh_journey_stepper_register_blocks() {
	$build_dir = __DIR__ . '/build';
	$manifest  = $build_dir . '/blocks-manifest.php';

	if ( function_exists( 'wp_register_block_types_from_metadata_collection' ) && file_exists( $manifest ) ) {
		wp_register_block_types_from_metadata_collection( $build_dir, $manifest );
		return;
	}

	foreach ( array( 'journey-stepper', 'journey-stage' ) as $block_folder ) {
		$block_path = $build_dir . '/' . $block_folder;

		if ( file_exists( $block_path . '/block.json' ) ) {
			register_block_type( $block_path );
		}
	}
}
add_action( 'init', 'meh_journey_stepper_register_blocks' );

/**
 * Registers the unsynced starter block pattern with four pre-populated stages.
 *
 * @return void
 */
function meh_journey_stepper_register_patterns() {
	if ( ! function_exists( 'register_block_pattern' ) ) {
		return;
	}

	$pattern_file = __DIR__ . '/patterns/journey-stepper-starter.php';

	if ( ! file_exists( $pattern_file ) ) {
		return;
	}

	$pattern = require $pattern_file;

	if ( is_array( $pattern ) && ! empty( $pattern['content'] ) ) {
		register_block_pattern( 'meh/journey-stepper-starter', $pattern );
	}
}
add_action( 'init', 'meh_journey_stepper_register_patterns' );
