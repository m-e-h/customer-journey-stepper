<?php
/**
 * PHPUnit tests for Customer Journey Stepper server-side rendering.
 *
 * @package CustomerJourneyStepper
 */

use PHPUnit\Framework\TestCase;

/**
 * Tests SSR markup, stage capping, unique IDs, image attributes, and XSS escaping.
 */
final class RenderTest extends TestCase {

	/**
	 * Temporary attachment IDs created during tests so they can be cleaned up.
	 *
	 * @var int[]
	 */
	private $created_attachments = array();

	/**
	 * Cleans up any temporary WordPress attachments created during a test.
	 *
	 * @return void
	 */
	protected function tearDown(): void {
		if ( function_exists( 'wp_delete_attachment' ) ) {
			foreach ( $this->created_attachments as $attachment_id ) {
				wp_delete_attachment( $attachment_id, true );
			}
		}

		$this->created_attachments = array();
		parent::tearDown();
	}

	/**
	 * Helper to build and render a `meh/journey-stepper` block.
	 *
	 * @param array $attrs  Parent block attributes.
	 * @param array $stages List of child stage attribute arrays.
	 * @return string Rendered HTML.
	 */
	private function render_stepper( array $attrs, array $stages ): string {
		$inner_blocks = array();

		foreach ( $stages as $stage_attrs ) {
			$inner_blocks[] = array(
				'blockName'    => 'meh/journey-stage',
				'attrs'        => $stage_attrs,
				'innerBlocks'  => array(),
				'innerHTML'    => '',
				'innerContent' => array(),
			);
		}

		$parsed_block = array(
			'blockName'    => 'meh/journey-stepper',
			'attrs'        => $attrs,
			'innerBlocks'  => $inner_blocks,
			'innerHTML'    => '',
			'innerContent' => array_fill( 0, count( $inner_blocks ), null ),
		);

		$block = new WP_Block( $parsed_block );
		return $block->render();
	}

	/**
	 * Creates a temporary attachment in WordPress or returns a stub ID offline.
	 *
	 * @param string $alt Default Media Library alt text.
	 * @return int Attachment ID.
	 */
	private function create_test_image_attachment( string $alt = 'Default stage graphic' ): int {
		if ( ! function_exists( 'wp_insert_attachment' ) ) {
			return 101;
		}

		$source_file = dirname( __DIR__, 2 ) . '/assets/demo/stage-01-capture.webp';
		$uploads     = wp_upload_dir();
		$target_file = trailingslashit( $uploads['path'] ) . 'test-stepper-' . wp_unique_id() . '.webp';

		copy( $source_file, $target_file );

		$attachment_id = wp_insert_attachment(
			array(
				'post_mime_type' => 'image/webp',
				'post_title'     => 'Test Stepper Visual',
				'post_status'    => 'inherit',
			),
			$target_file
		);

		require_once ABSPATH . 'wp-admin/includes/image.php';
		$metadata = wp_generate_attachment_metadata( $attachment_id, $target_file );
		wp_update_attachment_metadata( $attachment_id, $metadata );
		update_post_meta( $attachment_id, '_wp_attachment_image_alt', $alt );

		$this->created_attachments[] = (int) $attachment_id;
		return (int) $attachment_id;
	}

	/**
	 * Returns empty string when zero stages exist.
	 *
	 * @return void
	 */
	public function test_returns_empty_string_when_no_stages_exist(): void {
		$html = $this->render_stepper(
			array(
				'heading' => 'Empty Stepper',
			),
			array()
		);

		$this->assertSame( '', trim( $html ) );
	}

	/**
	 * Caps rendered stages at six even if more inner blocks are present.
	 *
	 * @return void
	 */
	public function test_caps_rendered_stages_at_six(): void {
		$stages = array();
		for ( $i = 1; $i <= 8; $i++ ) {
			$stages[] = array(
				'label'       => 'Stage Number ' . $i,
				'description' => 'Description for stage ' . $i,
			);
		}

		$html = $this->render_stepper(
			array( 'heading' => 'Capped Stepper' ),
			$stages
		);

		$this->assertSame( 6, preg_match_all( '/class="meh-stepper__stage(?:\s|")/', $html ) );
		$this->assertSame( 6, preg_match_all( '/class="meh-stepper__media(?:\s|")/', $html ) );
		$this->assertStringContainsString( '--meh-stage-count: 6;', $html );
		$this->assertStringContainsString( 'Stage Number 6', $html );
		$this->assertStringNotContainsString( 'Stage Number 7', $html );
		$this->assertStringNotContainsString( 'Stage Number 8', $html );
	}

	/**
	 * Produces unique trigger and panel IDs across multiple steppers on one page.
	 *
	 * @return void
	 */
	public function test_outputs_unique_ids_for_multiple_instances(): void {
		$stages = array(
			array(
				'label'       => 'First',
				'description' => 'First step',
			),
			array(
				'label'       => 'Second',
				'description' => 'Second step',
			),
			array(
				'label'       => 'Third',
				'description' => 'Third step',
			),
		);

		$first_html  = $this->render_stepper( array( 'heading' => 'Stepper A' ), $stages );
		$second_html = $this->render_stepper( array( 'heading' => 'Stepper B' ), $stages );

		preg_match_all( '/\bid="([^"]+)"/', $first_html, $first_matches );
		preg_match_all( '/\bid="([^"]+)"/', $second_html, $second_matches );

		$first_ids  = $first_matches[1];
		$second_ids = $second_matches[1];

		$this->assertStringContainsString( 'aria-labelledby="' . $first_ids[0] . '"', $first_html );
		$this->assertStringContainsString( 'aria-labelledby="' . $second_ids[0] . '"', $second_html );
		$this->assertCount( 16, $first_ids );
		$this->assertCount( 16, $second_ids );
		$this->assertSame( array(), array_intersect( $first_ids, $second_ids ) );
		$this->assertMatchesRegularExpression( '/aria-controls="meh-stepper-\d+-desc-0 meh-stepper-\d+-panel-0"/', $first_html );
		$this->assertMatchesRegularExpression( '/role="region"\s+aria-labelledby="meh-stepper-\d+-label-0"/', $first_html );
		$this->assertDoesNotMatchRegularExpression( '/\saria-expanded=/', $first_html );
		$this->assertDoesNotMatchRegularExpression( '/\saria-current=/', $first_html );
		$this->assertDoesNotMatchRegularExpression( '/\saria-describedby=/', $first_html );
		$this->assertStringContainsString( 'data-wp-bind--aria-current="state.ariaCurrent"', $first_html );
		$this->assertStringContainsString( 'data-wp-bind--aria-describedby="state.ariaDescribedBy"', $first_html );
		$this->assertStringContainsString( 'data-wp-bind--inert="state.isDescriptionInert"', $first_html );
		$this->assertDoesNotMatchRegularExpression( '/\sinert(?:=|\s|>)/', $first_html );
	}

	/**
	 * Applies eager/high-priority loading on stage 0 and lazy loading on stages 1..N,
	 * and honors per-stage mediaAlt override.
	 *
	 * @return void
	 */
	public function test_image_loading_priority_and_alt_override(): void {
		$attachment_id = $this->create_test_image_attachment( 'Library default alt' );

		$html = $this->render_stepper(
			array( 'heading' => 'Media Priority Test' ),
			array(
				array(
					'label'       => 'Stage 1',
					'description' => 'Desc 1',
					'mediaId'     => $attachment_id,
					'mediaAlt'    => 'Custom stage one alt',
				),
				array(
					'label'       => 'Stage 2',
					'description' => 'Desc 2',
					'mediaId'     => $attachment_id,
					'mediaAlt'    => '',
				),
				array(
					'label'       => 'Stage 3',
					'description' => 'Desc 3',
					'mediaId'     => $attachment_id,
					'mediaAlt'    => '',
				),
			)
		);

		preg_match_all( '/<img\b[^>]*>/', $html, $img_matches );
		$images = $img_matches[0];

		$this->assertCount( 3, $images );
		$this->assertStringContainsString( 'loading="eager"', $images[0] );
		$this->assertStringContainsString( 'decoding="async"', $images[0] );
		$this->assertStringContainsString( 'sizes="(min-width: 80rem) 44rem, (min-width: 56rem) 56vw, calc(100vw - 4rem)"', $images[0] );
		$this->assertStringContainsString( 'alt="Custom stage one alt"', $images[0] );

		$this->assertStringContainsString( 'loading="lazy"', $images[1] );
		$this->assertStringContainsString( 'decoding="async"', $images[1] );
		$this->assertStringContainsString( '(min-width: 56rem) 56vw', $images[1] );
		$this->assertStringNotContainsString( 'fetchpriority="high"', $images[1] );

		$this->assertStringContainsString( 'loading="lazy"', $images[2] );
		$this->assertStringNotContainsString( 'fetchpriority="high"', $images[2] );
		$this->assertStringContainsString( 'Upcoming step.', $html );
	}

	/** A decorative stage deliberately suppresses both possible sources of alt text. */
	public function test_decorative_image_has_empty_alt(): void {
		$stage = array(
			'mediaId'      => $this->create_test_image_attachment( 'Library description' ),
			'mediaAlt'     => 'Previous override',
			'isDecorative' => true,
		);
		$html  = $this->render_stepper( array(), array( $stage ) );
		$this->assertStringContainsString( 'alt=""', $html );
		$this->assertStringNotContainsString( 'Library description', $html );
		$this->assertStringNotContainsString( 'Previous override', $html );
	}

	/**
	 * Leaves `fetchpriority` unset at block render time so WordPress core's
	 * content-level loading optimization coordinates LCP priority across the page.
	 *
	 * @return void
	 */
	public function test_defers_fetchpriority_to_wordpress_core_loading_optimization(): void {
		$attachment_id = $this->create_test_image_attachment();
		$stages        = array(
			array(
				'label'       => 'Stage 1',
				'description' => 'Desc 1',
				'mediaId'     => $attachment_id,
			),
			array(
				'label'       => 'Stage 2',
				'description' => 'Desc 2',
				'mediaId'     => $attachment_id,
			),
		);

		$first_html  = $this->render_stepper( array( 'heading' => 'First' ), $stages );
		$second_html = $this->render_stepper( array( 'heading' => 'Second' ), $stages );

		preg_match_all( '/<img\b[^>]*>/', $first_html, $first_imgs );
		preg_match_all( '/<img\b[^>]*>/', $second_html, $second_imgs );

		$this->assertStringContainsString( 'loading="eager"', $first_imgs[0][0] );
		$this->assertStringContainsString( 'loading="eager"', $second_imgs[0][0] );
		$this->assertStringNotContainsString( 'fetchpriority="high"', $first_imgs[0][0] );
		$this->assertStringNotContainsString( 'fetchpriority="high"', $second_imgs[0][0] );
		$this->assertStringContainsString( 'loading="lazy"', $second_imgs[0][1] );
	}

	/**
	 * Escapes malicious HTML/JS injected into heading, intro, label, description, and mediaAlt.
	 *
	 * @return void
	 */
	public function test_escapes_malicious_markup_in_all_text_fields(): void {
		$attachment_id = $this->create_test_image_attachment();
		$xss_payload   = '<script>alert("xss")</script><img src=x onerror="alert(1)">Safe Text';
		$attr_payload  = '" onmouseover="alert(2)" data-evil="1';

		$html = $this->render_stepper(
			array(
				'heading' => $xss_payload,
				'intro'   => '<a href="javascript:alert(3)" onclick="alert(4)">Click</a> ' . $xss_payload,
			),
			array(
				array(
					'label'       => $xss_payload,
					'description' => $xss_payload,
					'mediaId'     => $attachment_id,
					'mediaAlt'    => $attr_payload,
				),
			)
		);

		$this->assertStringNotContainsString( 'alert("xss")', $html );
		$this->assertStringNotContainsString( 'onerror=', $html );
		$this->assertStringNotContainsString( 'onclick=', $html );
		$this->assertStringNotContainsString( 'javascript:', $html );
		$this->assertStringContainsString( 'alt="&quot; onmouseover=&quot;alert(2)&quot; data-evil=&quot;1"', $html );
		$this->assertStringContainsString( 'Safe Text', $html );

		// Parse rendered DOM to verify only the two trusted inline scripts exist
		// (pre-grid pending bootstrap and post-grid height reservation) and no
		// element received an injected event handler attribute.
		$dom = new DOMDocument();
		libxml_use_internal_errors( true );
		$dom->loadHTML( '<?xml encoding="utf-8" ?>' . $html );
		libxml_clear_errors();

		$xpath   = new DOMXPath( $dom );
		$scripts = $xpath->query( '//script' );
		$this->assertSame( 2, $scripts ? $scripts->length : 0 );
		// User content must never affect the inline scripts, including their CSP hashes.
		$clean = new DOMDocument();
		$clean->loadHTML( '<?xml encoding="utf-8" ?>' . $this->render_stepper( array(), array( array() ) ) );
		libxml_clear_errors();
		$expected_scripts = $clean->getElementsByTagName( 'script' );
		$this->assertSame( 2, $expected_scripts->length );

		foreach ( array( 0, 1 ) as $index ) {
			$script   = $scripts->item( $index );
			$expected = $expected_scripts->item( $index );
			$this->assertFalse( $script->hasAttribute( 'src' ) );
			$this->assertSame( $expected->nodeValue, $script->nodeValue ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		}

		// The pre-grid bootstrap must set data-meh-pending before the grid parses.
		$this->assertStringContainsString( 'data-meh-pending', $scripts->item( 0 )->nodeValue ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		$this->assertSame( 1, $xpath->query( '//div[@class="meh-stepper__grid"]/preceding-sibling::script' )->length );
		$this->assertSame( 1, $xpath->query( '//div[@class="meh-stepper__grid"]/following-sibling::script' )->length );

		$nodes = $xpath->query( '//@*[starts-with(name(), "on") or name()="data-evil"]' );
		$this->assertSame( 0, $nodes ? $nodes->length : 0 );
	}

	/**
	 * Clamps heading levels to H2-H4 and generates matching child headings.
	 *
	 * @return void
	 */
	public function test_maintains_heading_hierarchy_and_clamps_invalid_levels(): void {
		$html = $this->render_stepper(
			array(
				'heading'      => 'Valid H3 Section',
				'headingLevel' => 3,
			),
			array(
				array(
					'label'       => 'First Stage',
					'description' => 'Details',
				),
			)
		);

		$this->assertStringContainsString( '<h3 class="meh-stepper__heading" id="', $html );
		$this->assertStringContainsString( '<h4 class="meh-stepper__stage-heading">', $html );

		$clamped_html = $this->render_stepper(
			array(
				'heading'      => 'Clamped Section',
				'headingLevel' => 9,
			),
			array(
				array(
					'label'       => 'First Stage',
					'description' => 'Details',
				),
			)
		);

		$this->assertStringContainsString( '<h2 class="meh-stepper__heading" id="', $clamped_html );
		$this->assertStringContainsString( '<h3 class="meh-stepper__stage-heading">', $clamped_html );
	}

	/**
	 * Applies valid headerAlign classes and ignores invalid values.
	 *
	 * @return void
	 */
	public function test_applies_valid_header_alignment_and_ignores_invalid_values(): void {
		$centered = $this->render_stepper(
			array(
				'heading'     => 'Centered Section',
				'headerAlign' => 'center',
			),
			array(
				array(
					'label'       => 'First Stage',
					'description' => 'Details',
				),
			)
		);

		$this->assertStringContainsString( '<header class="meh-stepper__header has-text-align-center">', $centered );

		$invalid = $this->render_stepper(
			array(
				'heading'     => 'Invalid Align',
				'headerAlign' => 'center" onclick="alert(1)',
			),
			array(
				array(
					'label'       => 'First Stage',
					'description' => 'Details',
				),
			)
		);

		$this->assertStringContainsString( '<header class="meh-stepper__header">', $invalid );
		$this->assertStringNotContainsString( 'onclick=', $invalid );
	}
}
