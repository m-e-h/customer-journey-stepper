<?php
/**
 * Minimal WordPress core function stubs for offline PHPUnit execution.
 *
 * @package CustomerJourneyStepper
 */

if ( ! function_exists( '__' ) ) {
	/**
	 * Stub translation helper.
	 *
	 * @param string $text Text to return.
	 * @return string
	 */
	function __( $text ) {
		return (string) $text;
	}
}

if ( ! function_exists( 'esc_html__' ) ) {
	/**
	 * Stub escaped translation helper.
	 *
	 * @param string $text Text to escape.
	 * @return string
	 */
	function esc_html__( $text ) {
		return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'esc_html' ) ) {
	/**
	 * Stub HTML escaping helper.
	 *
	 * @param string $text Text to escape.
	 * @return string
	 */
	function esc_html( $text ) {
		return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'esc_attr' ) ) {
	/**
	 * Stub attribute escaping helper.
	 *
	 * @param string $text Attribute text to escape.
	 * @return string
	 */
	function esc_attr( $text ) {
		return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'absint' ) ) {
	/**
	 * Stub non-negative integer cast.
	 *
	 * @param mixed $maybeint Input value.
	 * @return int
	 */
	function absint( $maybeint ) {
		return abs( (int) $maybeint );
	}
}

if ( ! function_exists( 'wp_strip_all_tags' ) ) {
	/**
	 * Stub tag stripping helper.
	 *
	 * @param string $text Input text.
	 * @return string
	 */
	function wp_strip_all_tags( $text ) {
		$text = preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', (string) $text );
		// phpcs:ignore WordPress.WP.AlternativeFunctions.strip_tags_strip_tags
		return trim( strip_tags( (string) $text ) );
	}
}

if ( ! function_exists( 'wp_kses' ) ) {
	/**
	 * Stub KSES sanitizer for offline unit tests.
	 *
	 * @param string $content      Raw HTML content.
	 * @param array  $allowed_html Allowed tags map.
	 * @return string
	 */
	function wp_kses( $content, $allowed_html ) {
		$content = preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', (string) $content );
		$tags    = array_map(
			static function ( $tag ) {
				return '<' . $tag . '>';
			},
			array_keys( $allowed_html )
		);
		// phpcs:ignore WordPress.WP.AlternativeFunctions.strip_tags_strip_tags
		$stripped = strip_tags( (string) $content, implode( '', $tags ) );
		$cleaned  = preg_replace( '/\s+on[a-z]+\s*=\s*(["\']).*?\1/i', '', $stripped );

		return (string) preg_replace( '/javascript\s*:/i', '', (string) $cleaned );
	}
}

if ( ! function_exists( 'wp_unique_id' ) ) {
	/**
	 * Stub unique ID generator.
	 *
	 * @param string $prefix Optional prefix.
	 * @return string
	 */
	function wp_unique_id( $prefix = '' ) {
		static $id_counter = 0;
		return $prefix . (string) ++$id_counter;
	}
}

if ( ! function_exists( 'get_block_wrapper_attributes' ) ) {
	/**
	 * Stub block wrapper attribute builder.
	 *
	 * @param array $extra_attributes Additional attributes.
	 * @return string
	 */
	function get_block_wrapper_attributes( $extra_attributes = array() ) {
		$attrs = array_merge(
			array( 'class' => 'wp-block-meh-journey-stepper' ),
			$extra_attributes
		);
		$parts = array();

		foreach ( $attrs as $key => $value ) {
			$parts[] = sprintf( '%s="%s"', esc_attr( $key ), esc_attr( $value ) );
		}

		return implode( ' ', $parts );
	}
}

if ( ! function_exists( 'wp_interactivity_data_wp_context' ) ) {
	/**
	 * Stub Interactivity API context serializer.
	 *
	 * @param array $context Context payload.
	 * @return string
	 */
	function wp_interactivity_data_wp_context( $context ) {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.json_encode_json_encode
		return "data-wp-context='" . htmlspecialchars( (string) json_encode( $context ), ENT_QUOTES, 'UTF-8' ) . "'";
	}
}

if ( ! function_exists( 'wp_get_attachment_image' ) ) {
	/**
	 * Stub attachment image renderer.
	 *
	 * @param int    $attachment_id Attachment ID.
	 * @param string $size          Image size.
	 * @param bool   $icon          Whether to use icon.
	 * @param array  $attr          Additional image attributes.
	 * @return string
	 */
	function wp_get_attachment_image( $attachment_id, $size = 'large', $icon = false, $attr = array() ) {
		if ( $attachment_id <= 0 ) {
			return '';
		}

		$default_attr = array(
			'src'    => 'https://example.test/media-' . $attachment_id . '.webp',
			'alt'    => 'Default alt text',
			'width'  => '800',
			'height' => '600',
		);
		$merged       = array_merge( $default_attr, $attr );
		$parts        = array();

		foreach ( $merged as $key => $value ) {
			$parts[] = sprintf( '%s="%s"', esc_attr( $key ), esc_attr( $value ) );
		}

		return '<img ' . implode( ' ', $parts ) . ' />';
	}
}

if ( ! function_exists( 'wp_print_inline_script_tag' ) ) {
	/**
	 * Stub inline script tag printer.
	 *
	 * @param string $data       Inline JavaScript code.
	 * @param array  $attributes Optional script tag attributes.
	 * @return void
	 */
	function wp_print_inline_script_tag( $data, $attributes = array() ) {
		$parts = array();

		foreach ( $attributes as $key => $value ) {
			if ( true === $value ) {
				$parts[] = esc_attr( $key );
			} elseif ( false !== $value && null !== $value ) {
				$parts[] = sprintf( '%s="%s"', esc_attr( $key ), esc_attr( (string) $value ) );
			}
		}

		$attr_html = empty( $parts ) ? '' : ' ' . implode( ' ', $parts );
		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<script' . $attr_html . ">\n" . $data . "\n</script>\n";
	}
}

if ( ! function_exists( 'add_action' ) ) {
	/**
	 * Allow the plugin entry point to declare hooks without booting WordPress.
	 */
	function add_action() {
		return true;
	}
}
