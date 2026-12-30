<?php
/**
 * PHPUnit bootstrap for Customer Journey Stepper tests.
 *
 * Uses the WordPress PHPUnit suite when WP_TESTS_DIR is set, falls back to an
 * enclosing WordPress installation (such as WordPress Studio), and loads
 * lightweight core stubs when executed outside WordPress.
 *
 * @package CustomerJourneyStepper
 */

$plugin_dir = dirname( __DIR__, 2 );
$wp_tests   = getenv( 'WP_TESTS_DIR' );

if ( $wp_tests && file_exists( $wp_tests . '/includes/functions.php' ) ) {
	require_once $wp_tests . '/includes/functions.php';

	tests_add_filter(
		'muplugins_loaded',
		static function () use ( $plugin_dir ) {
			require_once $plugin_dir . '/customer-journey-stepper.php';
		}
	);

	require_once $wp_tests . '/includes/bootstrap.php';
	return;
}

$wp_load = dirname( __DIR__, 5 ) . '/wp-load.php';

if ( file_exists( $wp_load ) ) {
	if ( ! defined( 'WP_USE_THEMES' ) ) {
		define( 'WP_USE_THEMES', false );
	}

	require_once $wp_load;
	require_once $plugin_dir . '/customer-journey-stepper.php';

	if ( ! WP_Block_Type_Registry::get_instance()->is_registered( 'meh/journey-stepper' ) ) {
		meh_journey_stepper_register_blocks();
	}

	return;
}

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', $plugin_dir . '/' );
}

require_once __DIR__ . '/stubs/class-wp-block.php';
require_once __DIR__ . '/stubs/wp-functions.php';
require_once $plugin_dir . '/customer-journey-stepper.php';
