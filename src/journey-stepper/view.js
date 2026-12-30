/**
 * Front-end Interactivity API store for the Customer Journey Stepper block.
 *
 * Loaded on demand as an ES module via `viewScriptModule` with zero
 * third-party runtime dependencies.
 */
import {
	getContext,
	getElement,
	store,
	withScope,
	withSyncEvent,
} from '@wordpress/interactivity';

const MIN_INTERVAL_MS = 2000;
const MAX_INTERVAL_MS = 15000;
const DESC_GAP_PX = 16;

function isSplitLayout( grid ) {
	return (
		!! grid &&
		window
			.getComputedStyle( grid )
			.getPropertyValue( '--meh-layout' )
			.trim() === 'split'
	);
}

// Compute untransformed offsets and connector scales so desktop stage rows stay
// compact and glide smoothly using transform/opacity only (zero CLS).
function measureSplitMetrics( grid, activeIndex ) {
	const stages = Array.from( grid.querySelectorAll( '.meh-stepper__stage' ) );

	// Batch all layout reads before any style writes to avoid forced reflows.
	const metrics = stages.map( ( stage ) => {
		const desc = stage.querySelector( '.meh-stepper__description' );
		const badge = stage.querySelector( '.meh-stepper__number' );
		const descHeight = desc ? desc.offsetHeight : 0;
		return {
			stage,
			offset: descHeight > 0 ? descHeight + DESC_GAP_PX : 0,
			compactGap: Math.max(
				0,
				stage.offsetHeight - ( badge ? badge.offsetHeight : 0 )
			),
		};
	} );

	const maxOffset = Math.max( 0, ...metrics.map( ( item ) => item.offset ) );

	grid.style.setProperty( '--meh-desc-max', `${ maxOffset }px` );
	grid.style.setProperty(
		'--meh-active-offset',
		`${ metrics[ activeIndex ]?.offset || 0 }px`
	);

	metrics.forEach( ( { stage, offset, compactGap }, index ) => {
		if ( index >= metrics.length - 1 ) {
			return;
		}
		const fullLen = compactGap + maxOffset;
		const compactScale = fullLen > 0 ? compactGap / fullLen : 0;
		const activeScale = fullLen > 0 ? ( compactGap + offset ) / fullLen : 1;

		stage.style.setProperty(
			'--meh-compact-scale',
			String( compactScale )
		);
		stage.style.setProperty( '--meh-active-scale', String( activeScale ) );
	} );
}

function updateActiveOffset( grid, activeIndex ) {
	const stages = grid.querySelectorAll( '.meh-stepper__stage' );
	const desc = stages[ activeIndex ]?.querySelector(
		'.meh-stepper__description'
	);
	const height = desc ? desc.offsetHeight : 0;
	const offset = height > 0 ? height + DESC_GAP_PX : 0;
	grid.style.setProperty( '--meh-active-offset', `${ offset }px` );
}

// On narrow accordion layouts, collapsing an earlier stage can push the newly
// selected stage above the viewport. Only scroll when it moved out of view.
function keepStageInView( trigger ) {
	const grid = trigger?.closest( '.meh-stepper__grid' );
	if ( ! grid || isSplitLayout( grid ) ) {
		return;
	}

	const stage = trigger.closest( '.meh-stepper__stage' );
	if ( ! stage ) {
		return;
	}

	if ( stage.getBoundingClientRect().top < 0 ) {
		stage.scrollIntoView( { block: 'nearest' } );
	}
}

const { state } = store( 'meh/journey-stepper', {
	state: {
		get isActive() {
			const context = getContext();
			return context.index === context.activeIndex;
		},

		get isComplete() {
			const context = getContext();
			return context.index < context.activeIndex;
		},

		get isUpcoming() {
			const context = getContext();
			return context.index > context.activeIndex;
		},

		get statusText() {
			const context = getContext();
			const labels = state.statusLabels || {};

			if ( context.index < context.activeIndex ) {
				return labels.complete || ', Completed step';
			}

			if ( context.index === context.activeIndex ) {
				return labels.active || ', Current step';
			}

			return labels.upcoming || ', Upcoming step';
		},
	},

	actions: {
		selectStage() {
			const context = getContext();
			context.activeIndex = context.index;
			context.stoppedByUser = true;

			const { ref } = getElement();
			window.requestAnimationFrame( () => keepStageInView( ref ) );
		},

		handleKeydown: withSyncEvent( ( event ) => {
			const context = getContext();
			const { total, index } = context;

			if ( total < 1 || event.altKey || event.ctrlKey || event.metaKey ) {
				return;
			}

			let nextIndex = null;

			switch ( event.key ) {
				case 'ArrowDown':
				case 'ArrowRight':
					nextIndex = ( index + 1 ) % total;
					break;
				case 'ArrowUp':
				case 'ArrowLeft':
					nextIndex = ( index - 1 + total ) % total;
					break;
				case 'Home':
					nextIndex = 0;
					break;
				case 'End':
					nextIndex = total - 1;
					break;
				default:
					return;
			}

			event.preventDefault();
			context.activeIndex = nextIndex;
			context.stoppedByUser = true;

			const { ref } = getElement();
			const root = ref?.closest(
				'[data-wp-interactive="meh/journey-stepper"]'
			);
			const triggers = root?.querySelectorAll( '.meh-stepper__trigger' );
			// Focus after the reactive label and aria-expanded have been committed.
			window.requestAnimationFrame( () => {
				if ( ref.ownerDocument.activeElement === ref ) {
					const nextTrigger = triggers?.[ nextIndex ];
					nextTrigger?.focus();
					keepStageInView( nextTrigger );
				}
			} );
		} ),

		updateHover( event ) {
			getContext().isHovered = event.type === 'mouseenter';
		},

		updateFocus( event ) {
			const { ref } = getElement();
			if ( ! ref.contains( event.relatedTarget ) ) {
				getContext().hasFocus = event.type === 'focusin';
			}
		},
	},

	callbacks: {
		init() {
			const context = getContext();
			const { ref } = getElement();
			const inner = ref.querySelector( '.meh-stepper__inner' );
			const grid = ref.querySelector( '.meh-stepper__grid' );

			const updateLayout = withScope( () => {
				const wide = isSplitLayout( grid );
				context.isWide = wide;
				if ( wide && grid ) {
					measureSplitMetrics( grid, context.activeIndex );
				}
			} );

			// Measure before flipping `ready` so initial desktop positions and
			// connector scales settle without triggering load transitions.
			updateLayout();
			context.ready = true;

			let resizeObserver;
			if ( window.ResizeObserver && inner ) {
				resizeObserver = new window.ResizeObserver( updateLayout );
				resizeObserver.observe( inner );
			} else {
				window.addEventListener( 'resize', updateLayout );
			}

			let active = true;
			document.fonts?.ready?.then( () => {
				if ( active ) {
					updateLayout();
				}
			} );

			if ( ! context.autoplay ) {
				return () => {
					active = false;
					resizeObserver?.disconnect();
					if ( ! resizeObserver ) {
						window.removeEventListener( 'resize', updateLayout );
					}
				};
			}

			const mediaQuery = window.matchMedia(
				'(prefers-reduced-motion: reduce)'
			);
			context.reducedMotion = mediaQuery.matches;
			context.isHovered = !! grid?.matches( ':hover' );
			context.hasFocus = ref.matches( ':focus-within' );

			const handlePreferenceChange = withScope( ( event ) => {
				context.reducedMotion = event.matches;
			} );

			mediaQuery.addEventListener( 'change', handlePreferenceChange );

			const updateVisibility = withScope( () => {
				context.pageHidden = document.hidden;
			} );
			updateVisibility();
			document.addEventListener( 'visibilitychange', updateVisibility );

			// Observe the actual controls, even on pages with a long intro.
			let observer;
			if ( window.IntersectionObserver && grid ) {
				observer = new window.IntersectionObserver(
					withScope( ( entries ) => {
						context.inView =
							entries[ entries.length - 1 ].isIntersecting;
					} )
				);
				observer.observe( grid );
			} else {
				context.inView = true;
			}

			return () => {
				active = false;
				resizeObserver?.disconnect();
				if ( ! resizeObserver ) {
					window.removeEventListener( 'resize', updateLayout );
				}
				observer?.disconnect();
				document.removeEventListener(
					'visibilitychange',
					updateVisibility
				);
				mediaQuery.removeEventListener(
					'change',
					handlePreferenceChange
				);
			};
		},

		syncLayout() {
			const context = getContext();
			const activeIndex = context.activeIndex;
			if ( ! context.isWide ) {
				return;
			}

			const grid = getElement().ref.querySelector( '.meh-stepper__grid' );
			if ( grid ) {
				updateActiveOffset( grid, activeIndex );
			}
		},

		manageAutoplay() {
			const context = getContext();

			if (
				! context.autoplay ||
				! context.isWide ||
				! context.inView ||
				context.pageHidden ||
				context.isHovered ||
				context.hasFocus ||
				context.stoppedByUser ||
				context.reducedMotion ||
				context.total < 2
			) {
				return;
			}

			// Reading activeIndex registers it as a reactive dependency so each advance reschedules.
			const currentIndex = context.activeIndex;
			const rawInterval = Number( context.autoplayInterval ) || 5000;
			const interval = Math.max(
				MIN_INTERVAL_MS,
				Math.min( MAX_INTERVAL_MS, rawInterval )
			);

			// The final stage has no outgoing connector. CSS supplies the
			// starting transform for the current layout and reading direction.
			const connectors = getElement().ref.querySelectorAll(
				'.meh-stepper__progress'
			);
			const progress = connectors[ currentIndex ]?.animate?.(
				[ { transform: 'none' } ],
				{ duration: interval, fill: 'forwards' }
			);

			const timer = window.setTimeout(
				withScope( () => {
					context.activeIndex = ( currentIndex + 1 ) % context.total;
				} ),
				interval
			);

			return () => {
				window.clearTimeout( timer );
				progress?.cancel();
			};
		},
	},
} );
