<?php
/**
 * Minimal WP_Block stub for running PHPUnit tests outside a WordPress checkout.
 *
 * @package CustomerJourneyStepper
 */

if ( ! class_exists( 'WP_Block' ) ) {
	/**
	 * Lightweight stand-in for WordPress core's WP_Block class.
	 */
	class WP_Block {

		/**
		 * Block type name.
		 *
		 * @var string
		 */
		public $name = '';

		/**
		 * Parsed block attributes.
		 *
		 * @var array
		 */
		public $attributes = array();

		/**
		 * Parsed child WP_Block instances.
		 *
		 * @var WP_Block[]
		 */
		public $inner_blocks = array();

		/**
		 * Builds a stub block tree from a parsed block array.
		 *
		 * @param array $block Parsed block data.
		 */
		public function __construct( $block ) {
			$this->name       = isset( $block['blockName'] ) ? $block['blockName'] : '';
			$this->attributes = isset( $block['attrs'] ) ? $block['attrs'] : array();

			if ( ! empty( $block['innerBlocks'] ) ) {
				foreach ( $block['innerBlocks'] as $inner ) {
					$this->inner_blocks[] = new self( $inner );
				}
			}
		}

		/**
		 * Renders the block via the parent `render.php` template.
		 *
		 * @return string Rendered HTML.
		 */
		public function render() {
			$attributes = $this->attributes;
			$content    = '';
			$block      = $this;

			ob_start();
			include dirname( __DIR__, 3 ) . '/src/journey-stepper/render.php';
			return (string) ob_get_clean();
		}
	}
}
