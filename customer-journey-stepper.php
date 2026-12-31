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

/**
 * Return the first invalid stage count, including steppers inside containers.
 *
 * Only immediate Journey Stage children contribute to a stepper, as in render.php.
 *
 * @param array $blocks Parsed blocks from the document.
 * @return int|null Invalid count (including zero), or null for valid content.
 */
function meh_journey_stepper_invalid_count( array $blocks ) {
	foreach ( $blocks as $block ) {
		$children = $block['innerBlocks'];
		if ( 'meh/journey-stepper' === $block['blockName'] ) {
			$count = 0;
			foreach ( $children as $child ) {
				if ( 'meh/journey-stage' === $child['blockName'] ) {
					++$count;
				}
			}
			if ( $count < 3 || $count > 6 ) {
				return $count;
			}
		}

		if ( $children ) {
			$invalid = meh_journey_stepper_invalid_count( $children );
			if ( null !== $invalid ) {
				return $invalid;
			}
		}
	}

	return null;
}

/**
 * Enforce the count on publication and live updates, including Code editor saves.
 *
 * @param stdClass|WP_Error $prepared Prepared post, template or previous error.
 * @param WP_REST_Request   $request Current REST request.
 * @return stdClass|WP_Error Unchanged post or a validation error.
 */
function meh_journey_stepper_validate_publication( $prepared, $request ) {
	if ( is_wp_error( $prepared ) || preg_match( '#/autosaves/?$#', $request->get_route() ) ) {
		return $prepared;
	}

	// An update can omit the status, or publish a saved draft with only a status.
	if ( ! isset( $prepared->post_content ) && ! isset( $prepared->post_status ) ) {
		return $prepared;
	}
	$existing = ! empty( $prepared->ID ) ? get_post( $prepared->ID ) : null;
	$status   = $prepared->post_status ?? $existing->post_status ?? 'draft';
	if ( ! in_array( $status, array( 'publish', 'future', 'private' ), true ) ) {
		return $prepared;
	}

	$content = $prepared->post_content ?? $existing->post_content ?? '';
	if ( false === strpos( $content, 'wp:meh/journey-stepper' ) ) {
		return $prepared;
	}

	$count = meh_journey_stepper_invalid_count( parse_blocks( $content ) );
	if ( null === $count ) {
		return $prepared;
	}

	return new WP_Error(
		'meh_journey_stepper_invalid_count',
		sprintf(
			/* translators: %d: number of stages in the first invalid stepper. */
			__( 'Each Customer Journey Stepper needs 3 to 6 stages. One has %d. Add or remove stages before publishing or updating.', 'customer-journey-stepper' ),
			$count
		),
		array( 'status' => 400 )
	);
}

/**
 * Cover block editor post types, including synced patterns and FSE templates.
 */
function meh_journey_stepper_register_validation() {
	foreach ( get_post_types( array( 'show_in_rest' => true ) ) as $post_type ) {
		if ( post_type_supports( $post_type, 'editor' ) ) {
			add_filter( 'rest_pre_insert_' . $post_type, 'meh_journey_stepper_validate_publication', 10, 2 );
		}
	}
}
add_action( 'rest_api_init', 'meh_journey_stepper_register_validation' );
