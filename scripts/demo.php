<?php
/**
 * Seed a fresh Playground session with the starter pattern and real attachments.
 *
 * @package CustomerJourneyStepper
 */

defined( 'ABSPATH' ) || exit;

( static function () {
	require_once ABSPATH . 'wp-admin/includes/image.php';

	$images = array(
		'stage-01-capture.webp'  => 'Signup and enrichment signals flow into one timeline.',
		'stage-02-evaluate.webp' => 'Readiness score of 84 with two milestones passed and a third ready.',
		'stage-03-automate.webp' => 'A qualified account triggers a checklist, an owner alert and a follow-up.',
		'stage-04-measure.webp'  => 'A retention chart shows 2.4 days to value, a 31% activation lift and 94.2% retention.',
	);

	$index   = 0;
	$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered( 'meh/journey-stepper-starter' );
	$parent  = parse_blocks( $pattern['content'] )[0];

	foreach ( $images as $filename => $alt ) {
		$file = WP_PLUGIN_DIR . '/customer-journey-stepper/assets/demo/' . $filename;
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Bundled local WebP asset.
		$upload = wp_upload_bits( $filename, null, file_get_contents( $file ) );
		if ( $upload['error'] ) {
			throw new RuntimeException( esc_html( $upload['error'] ) );
		}
		$id = wp_insert_attachment(
			array(
				'post_mime_type' => 'image/webp',
				'post_title'     => pathinfo( $filename, PATHINFO_FILENAME ),
			),
			$upload['file'],
			0,
			true
		);
		if ( is_wp_error( $id ) ) {
			throw new RuntimeException( esc_html( $id->get_error_message() ) );
		}
		wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
		update_post_meta( $id, '_wp_attachment_image_alt', $alt );
		$parent['innerBlocks'][ $index ]['attrs']['mediaId'] = $id;
		++$index;
	}

	$parent['attrs']['heading']         = 'Guide every customer from signup to lasting value';
	$parent['attrs']['intro']           = 'Explore each milestone to see how connected signals, live scoring, and automated guidance keep teams aligned.';
	$light                              = $parent;
	$light['attrs']['heading']          = 'See the workflow in motion';
	$light['attrs']['intro']            = 'Follow the journey automatically, pause it, or choose a stage to explore at your own pace.';
	$light['attrs']['className']        = 'is-style-light';
	$light['attrs']['autoplay']         = true;
	$light['attrs']['autoplayInterval'] = 4500;

	$content = serialize_blocks( array( $parent, $light ) );
	$page    = wp_insert_post(
		wp_slash(
			array(
				'post_title'   => 'Customer Journey Stepper Demo',
				'post_name'    => 'journey-stepper-demo',
				'post_content' => $content,
				'post_type'    => 'page',
				'post_status'  => 'publish',
			)
		),
		true
	);
	if ( is_wp_error( $page ) ) {
		throw new RuntimeException( esc_html( $page->get_error_message() ) );
	}
	$GLOBALS['wp_rewrite']->set_permalink_structure( '/%postname%/' );
	flush_rewrite_rules( false );
} )();
