<?php
/**
 * Server-side rendering for the Customer Journey Stepper block.
 *
 * Coordinates markup for the parent `meh/journey-stepper` block and all child
 * `meh/journey-stage` inner blocks so front-end HTML stays deterministic,
 * accessible, and free of static-save deprecation risk.
 *
 * @package CustomerJourneyStepper
 *
 * @var array    $attributes Block attributes.
 * @var string   $content    Inner block content (unused; rendered dynamically).
 * @var WP_Block $block      Block instance containing parsed inner blocks.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$stages = array();

if ( isset( $block ) && $block instanceof WP_Block && ! empty( $block->inner_blocks ) ) {
	foreach ( $block->inner_blocks as $inner_block ) {
		if ( 'meh/journey-stage' !== $inner_block->name ) {
			continue;
		}

		$stages[] = is_array( $inner_block->attributes ) ? $inner_block->attributes : array();

		if ( count( $stages ) >= 6 ) {
			break;
		}
	}
}

if ( empty( $stages ) ) {
	return;
}

$stage_count = count( $stages );
$instance_id = wp_unique_id( 'meh-stepper-' );

$heading_level = isset( $attributes['headingLevel'] ) ? (int) $attributes['headingLevel'] : 2;
if ( ! in_array( $heading_level, array( 2, 3, 4 ), true ) ) {
	$heading_level = 2;
}
$stage_heading_level = min( 6, $heading_level + 1 );
$heading_tag         = 'h' . $heading_level;
$stage_heading_tag   = 'h' . $stage_heading_level;

$heading = isset( $attributes['heading'] ) ? (string) $attributes['heading'] : '';
$intro   = isset( $attributes['intro'] ) ? (string) $attributes['intro'] : '';

$header_align = isset( $attributes['headerAlign'] ) ? (string) $attributes['headerAlign'] : '';
$header_class = 'meh-stepper__header';
if ( in_array( $header_align, array( 'left', 'center', 'right' ), true ) ) {
	$header_class .= ' has-text-align-' . $header_align;
}

$autoplay          = ! empty( $attributes['autoplay'] );
$autoplay_interval = isset( $attributes['autoplayInterval'] ) ? (int) $attributes['autoplayInterval'] : 5000;
$autoplay_interval = max( 2000, min( 15000, $autoplay_interval ) );

// Status descriptions referenced via aria-describedby on collapsed stages so
// each trigger keeps a static accessible name without triggering duplicate
// screen-reader announcements on activation.
$status_labels = array(
	'complete' => __( 'Completed step.', 'customer-journey-stepper' ),
	'active'   => '',
	'upcoming' => __( 'Upcoming step.', 'customer-journey-stepper' ),
);

// Seed localized status strings and derived state closures for Interactivity API SSR.
if ( function_exists( 'wp_interactivity_state' ) ) {
	wp_interactivity_state(
		'meh/journey-stepper',
		array(
			'statusLabels'       => $status_labels,
			'isActive'           => static function () {
				$context = wp_interactivity_get_context();
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] === (int) $context['activeIndex'];
			},
			'isComplete'         => static function () {
				$context = wp_interactivity_get_context();
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] < (int) $context['activeIndex'];
			},
			'isUpcoming'         => static function () {
				$context = wp_interactivity_get_context();
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] > (int) $context['activeIndex'];
			},
			'ariaExpanded'       => static function () {
				$context = wp_interactivity_get_context();
				if ( empty( $context['ready'] ) ) {
					return null;
				}
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] === (int) $context['activeIndex'];
			},
			'ariaCurrent'        => static function () {
				$context = wp_interactivity_get_context();
				if ( empty( $context['ready'] ) ) {
					return null;
				}
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] === (int) $context['activeIndex']
					? 'step'
					: null;
			},
			'ariaDescribedBy'    => static function () {
				$context = wp_interactivity_get_context();
				if ( empty( $context['ready'] ) ) {
					return null;
				}
				if ( isset( $context['index'], $context['activeIndex'] ) && (int) $context['index'] === (int) $context['activeIndex'] ) {
					return ! empty( $context['descId'] ) ? $context['descId'] : null;
				}
				return ! empty( $context['statusId'] ) ? $context['statusId'] : null;
			},
			'isDescriptionInert' => static function () {
				$context = wp_interactivity_get_context();
				if ( empty( $context['ready'] ) ) {
					return false;
				}
				return isset( $context['index'], $context['activeIndex'] )
					&& (int) $context['index'] !== (int) $context['activeIndex'];
			},
			'statusText'         => static function () {
				$context = wp_interactivity_get_context();
				$state   = wp_interactivity_state();
				$labels  = isset( $state['statusLabels'] ) && is_array( $state['statusLabels'] )
					? $state['statusLabels']
					: array();
				$index   = isset( $context['index'] ) ? (int) $context['index'] : 0;
				$active  = isset( $context['activeIndex'] ) ? (int) $context['activeIndex'] : 0;

				if ( $index < $active ) {
					return isset( $labels['complete'] ) ? $labels['complete'] : '';
				}

				if ( $index === $active ) {
					return isset( $labels['active'] ) ? $labels['active'] : '';
				}

				return isset( $labels['upcoming'] ) ? $labels['upcoming'] : '';
			},
		)
	);
}

$root_context = array(
	'ready'            => false,
	'isWide'           => false,
	'activeIndex'      => 0,
	'total'            => $stage_count,
	'autoplay'         => $autoplay,
	'autoplayInterval' => $autoplay_interval,
	'inView'           => false,
	'pageHidden'       => false,
	'isHovered'        => false,
	'hasFocus'         => false,
	'stoppedByUser'    => false,
	'reducedMotion'    => false,
);

// Restrict inline RichText markup inside headings/buttons and descriptions.
$allowed_heading_html = array(
	'strong' => array(),
	'em'     => array(),
	'b'      => array(),
	'i'      => array(),
	'br'     => array(),
	'code'   => array(),
	'mark'   => array(),
	's'      => array(),
	'sub'    => array(),
	'sup'    => array(),
);

$allowed_copy_html = array_merge(
	$allowed_heading_html,
	array(
		'a' => array(
			'href'   => true,
			'rel'    => true,
			'target' => true,
		),
	)
);

$safe_heading = wp_kses( $heading, $allowed_heading_html );
$safe_intro   = wp_kses( $intro, $allowed_copy_html );

$wrapper     = array(
	'data-wp-interactive'      => 'meh/journey-stepper',
	'data-wp-init'             => 'callbacks.init',
	'data-wp-watch---layout'   => 'callbacks.syncLayout',
	'data-wp-watch---autoplay' => 'callbacks.manageAutoplay',
	'data-wp-on--focusin'      => 'actions.updateFocus',
	'data-wp-on--focusout'     => 'actions.updateFocus',
);
$has_heading = '' !== trim( wp_strip_all_tags( $safe_heading ) );
if ( $has_heading ) {
	$wrapper['aria-labelledby'] = $instance_id . '-title';
}
$wrapper_attributes = get_block_wrapper_attributes( $wrapper );
?>
<section <?php echo $wrapper_attributes; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> <?php echo wp_interactivity_data_wp_context( $root_context ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>
	<div class="meh-stepper__inner">
		<?php if ( $has_heading || '' !== trim( $safe_intro ) ) : ?>
			<header class="<?php echo esc_attr( $header_class ); ?>">
				<?php if ( $has_heading ) : ?>
					<<?php echo esc_attr( $heading_tag ); ?> class="meh-stepper__heading" id="<?php echo esc_attr( $wrapper['aria-labelledby'] ); ?>">
						<?php echo wp_kses( $safe_heading, $allowed_heading_html ); ?>
					</<?php echo esc_attr( $heading_tag ); ?>>
				<?php endif; ?>

				<?php if ( '' !== trim( $safe_intro ) ) : ?>
					<p class="meh-stepper__intro">
						<?php echo wp_kses( $safe_intro, $allowed_copy_html ); ?>
					</p>
				<?php endif; ?>
			</header>
		<?php endif; ?>

		<?php
		// Mark the container pending before the grid parses so first paint
		// matches the enhanced layout even across streaming packet boundaries.
		wp_print_inline_script_tag(
			<<<'JS'
(() => {
	const inner = document.currentScript?.parentElement;
	if ( ! inner ) {
		return;
	}
	const finish = () => inner.removeAttribute( 'data-meh-pending' );
	window.addEventListener( 'load', () => window.setTimeout( finish, 500 ), { once: true } );
	window.setTimeout( finish, 10000 );
	inner.setAttribute( 'data-meh-pending', '' );
})();
JS
		);
		?>

		<div
			class="meh-stepper__grid"
			data-wp-class--is-ready="context.ready"
			data-wp-on--mouseenter="actions.updateHover"
			data-wp-on--mouseleave="actions.updateHover"
			style="--meh-stage-count: <?php echo esc_attr( (string) $stage_count ); ?>;"
		>
			<?php foreach ( $stages as $index => $stage ) : ?>
				<?php
				$is_active   = ( 0 === $index );
				$stage_class = $is_active ? 'meh-stepper__stage is-active' : 'meh-stepper__stage is-upcoming';
				$media_class = $is_active ? 'meh-stepper__media is-active' : 'meh-stepper__media';
				$trigger_id  = $instance_id . '-trigger-' . $index;
				$label_id    = $instance_id . '-label-' . $index;
				$status_id   = $instance_id . '-status-' . $index;
				$desc_id     = $instance_id . '-desc-' . $index;
				$panel_id    = $instance_id . '-panel-' . $index;
				$controls    = $desc_id . ' ' . $panel_id;
				$step_number = sprintf( '%02d', $index + 1 );

				$raw_label       = isset( $stage['label'] ) ? (string) $stage['label'] : '';
				$raw_description = isset( $stage['description'] ) ? (string) $stage['description'] : '';
				$safe_label      = wp_kses( $raw_label, $allowed_heading_html );
				$safe_desc       = wp_kses( $raw_description, $allowed_copy_html );

				if ( '' === trim( $safe_label ) ) {
					$safe_label = sprintf(
						/* translators: %s: two-digit stage number such as 01 */
						esc_html__( 'Stage %s', 'customer-journey-stepper' ),
						$step_number
					);
				}

				$media_id  = isset( $stage['mediaId'] ) ? absint( $stage['mediaId'] ) : 0;
				$media_alt = isset( $stage['mediaAlt'] ) ? trim( wp_strip_all_tags( (string) $stage['mediaAlt'] ) ) : '';

				// Leave `fetchpriority` unset so WordPress core's content-level loading
				// optimization assigns `fetchpriority="high"` only when this image is
				// actually the page's primary LCP candidate (not competing with a hero).
				$img_attrs = array(
					'decoding' => 'async',
					'loading'  => $is_active ? 'eager' : 'lazy',
					'sizes'    => '(min-width: 80rem) 44rem, (min-width: 56rem) 56vw, calc(100vw - 4rem)',
				);

				if ( ! empty( $stage['isDecorative'] ) ) {
					$img_attrs['alt'] = '';
				} elseif ( '' !== $media_alt ) {
					$img_attrs['alt'] = $media_alt;
				}

				$image_html    = $media_id > 0 ? wp_get_attachment_image( $media_id, 'large', false, $img_attrs ) : '';
				$stage_context = wp_interactivity_data_wp_context(
					array(
						'index'    => $index,
						'descId'   => '' !== trim( $safe_desc ) ? $desc_id : '',
						'statusId' => $status_id,
					)
				);
				$media_context = wp_interactivity_data_wp_context( array( 'index' => $index ) );
				$status_text   = $is_active ? $status_labels['active'] : $status_labels['upcoming'];
				?>
				<div
					class="<?php echo esc_attr( $stage_class ); ?>"
					<?php echo $stage_context; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					data-wp-class--is-active="state.isActive"
					data-wp-class--is-complete="state.isComplete"
					data-wp-class--is-upcoming="state.isUpcoming"
				>
					<<?php echo esc_attr( $stage_heading_tag ); ?> class="meh-stepper__stage-heading">
						<button
							type="button"
							disabled data-wp-bind--disabled="!context.ready"
							class="meh-stepper__trigger"
							id="<?php echo esc_attr( $trigger_id ); ?>"
							aria-controls="<?php echo esc_attr( $controls ); ?>"
							data-wp-bind--aria-expanded="state.ariaExpanded"
							data-wp-bind--aria-current="state.ariaCurrent"
							data-wp-bind--aria-describedby="state.ariaDescribedBy"
							data-wp-on--click="actions.selectStage"
							data-wp-on--keydown="actions.handleKeydown"
						>
							<span class="meh-stepper__number" aria-hidden="true">
								<span class="meh-stepper__number-digit"><?php echo esc_html( $step_number ); ?></span>
								<svg class="meh-stepper__check" viewBox="0 0 16 16" width="14" height="14" focusable="false" aria-hidden="true">
									<path d="M3.25 8.5 6.5 11.75 12.75 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
								</svg>
							</span>
							<span class="meh-stepper__label" id="<?php echo esc_attr( $label_id ); ?>"><?php echo wp_kses( $safe_label, $allowed_heading_html ); ?></span>
						</button>
						<?php if ( $index < $stage_count - 1 ) : ?>
							<span class="meh-stepper__connector" aria-hidden="true">
								<?php if ( $autoplay ) : ?>
									<span class="meh-stepper__progress"></span>
								<?php endif; ?>
							</span>
						<?php endif; ?>
					</<?php echo esc_attr( $stage_heading_tag ); ?>>

					<span
						id="<?php echo esc_attr( $status_id ); ?>"
						hidden
						data-wp-text="state.statusText"
					><?php echo esc_html( $status_text ); ?></span>

					<div
						class="meh-stepper__description"
						id="<?php echo esc_attr( $desc_id ); ?>"
						data-wp-bind--inert="state.isDescriptionInert"
					>
						<?php if ( '' !== trim( $safe_desc ) ) : ?>
							<p><?php echo wp_kses( $safe_desc, $allowed_copy_html ); ?></p>
						<?php endif; ?>
					</div>
				</div>

				<div
					class="<?php echo esc_attr( $media_class ); ?>"
					id="<?php echo esc_attr( $panel_id ); ?>"
					role="region"
					aria-labelledby="<?php echo esc_attr( $label_id ); ?>"
					<?php echo $media_context; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					data-wp-class--is-active="state.isActive"
				>
					<?php if ( '' !== $image_html ) : ?>
						<?php echo $image_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php else : ?>
						<div class="meh-stepper__media-placeholder" aria-hidden="true">
							<span class="meh-stepper__media-placeholder-badge">
								<?php
								echo esc_html(
									sprintf(
										/* translators: %s: two-digit stage number such as 01 */
										__( 'Stage %s', 'customer-journey-stepper' ),
										$step_number
									)
								);
								?>
							</span>
							<p class="meh-stepper__media-placeholder-text">
								<?php echo esc_html( wp_strip_all_tags( $safe_label ) ); ?>
							</p>
						</div>
					<?php endif; ?>
				</div>
			<?php endforeach; ?>
		</div>

		<?php
		// Reserve the copy while view.js downloads. A font swap can change
		// the line count before the module takes over.
		wp_print_inline_script_tag(
			<<<'JS'
(() => {
	const inner = document.currentScript?.parentElement;
	const grid = inner?.querySelector( '.meh-stepper__grid' );
	if ( ! grid || ! inner.hasAttribute( 'data-meh-pending' ) ) {
		return;
	}
	const reserve = () => {
		if ( grid.classList.contains( 'is-ready' ) || ! inner.hasAttribute( 'data-meh-pending' ) ) {
			return;
		}
		const heights = Array.from( grid.querySelectorAll( '.meh-stepper__description' ), item => item.offsetHeight );
		grid.style.setProperty( '--meh-desc-max', Math.max( 0, ...heights ) + 'px' );
		grid.style.setProperty( '--meh-active-offset', ( heights[ 0 ] || 0 ) + 'px' );
	};
	reserve();
	document.fonts?.ready?.then( reserve );
})();
JS
		);
		?>
	</div>
</section>
