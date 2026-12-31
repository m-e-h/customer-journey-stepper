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

// Per-instance playback handles so hover/focus/tab-hide can pause in place
// and resume from the remaining time without snapping progress back to zero.
const playbackState = new WeakMap();

function resetPlayback( entry ) {
	if ( entry.timer ) {
		window.clearTimeout( entry.timer );
		entry.timer = null;
	}
	entry.animation?.cancel();
	entry.animation = null;
	entry.elapsed = 0;
	entry.startedAt = 0;
	entry.stageIndex = -1;
}

function pausePlayback( entry, interval ) {
	if ( entry.timer ) {
		window.clearTimeout( entry.timer );
		entry.timer = null;
		entry.elapsed = Math.min(
			interval,
			entry.elapsed + ( performance.now() - entry.startedAt )
		);
	}
	if ( entry.animation && entry.animation.playState === 'running' ) {
		entry.animation.pause();
	}
}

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
		return {
			stage,
			offset: desc?.offsetHeight ?? 0,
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
	const offset = desc?.offsetHeight ?? 0;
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

		get ariaExpanded() {
			const context = getContext();
			if ( ! context.ready ) {
				return null;
			}
			return context.index === context.activeIndex;
		},

		get ariaCurrent() {
			const context = getContext();
			if ( ! context.ready ) {
				return null;
			}
			return context.index === context.activeIndex ? 'step' : null;
		},

		get ariaDescribedBy() {
			const context = getContext();
			if ( ! context.ready ) {
				return null;
			}
			if ( context.index === context.activeIndex ) {
				return context.descId || null;
			}
			return context.statusId || null;
		},

		get isDescriptionInert() {
			const context = getContext();
			return Boolean(
				context.ready && context.index !== context.activeIndex
			);
		},

		get statusText() {
			const context = getContext();
			const labels = state.statusLabels || {};

			if ( context.index < context.activeIndex ) {
				return labels.complete || 'Completed step.';
			}

			if ( context.index === context.activeIndex ) {
				return labels.active || '';
			}

			return labels.upcoming || 'Upcoming step.';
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

			const { ref } = getElement();
			const isRtl =
				!! ref && window.getComputedStyle( ref ).direction === 'rtl';
			const stepForward = ( index + 1 ) % total;
			const stepBackward = ( index - 1 + total ) % total;
			let nextIndex = null;

			switch ( event.key ) {
				case 'ArrowDown':
					nextIndex = stepForward;
					break;
				case 'ArrowUp':
					nextIndex = stepBackward;
					break;
				case 'ArrowRight':
					nextIndex = isRtl ? stepBackward : stepForward;
					break;
				case 'ArrowLeft':
					nextIndex = isRtl ? stepForward : stepBackward;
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

			// Follow the WAI-ARIA accordion manual-activation pattern: arrow,
			// Home, and End keys move focus cleanly between stage triggers
			// without mutating state, while Enter/Space activates the focused stage.
			const root = ref?.closest(
				'[data-wp-interactive="meh/journey-stepper"]'
			);
			const nextTrigger = root?.querySelectorAll(
				'.meh-stepper__trigger'
			)?.[ nextIndex ];
			nextTrigger?.focus();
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
			const { ref } = getElement();
			const inner = ref.querySelector( '.meh-stepper__inner' );

			// Leave the static fallback untouched if the pending window already
			// expired or CSP prevented the bootstrap from running.
			if ( ! inner?.hasAttribute( 'data-meh-pending' ) ) {
				return;
			}

			const context = getContext();
			const grid = ref.querySelector( '.meh-stepper__grid' );

			const updateLayout = withScope( () => {
				const wide = isSplitLayout( grid );
				context.isWide = wide;
				if ( wide && grid ) {
					measureSplitMetrics( grid, context.activeIndex );
				}
				// The first post-hydration layout has committed the connector
				// scales. Subsequent stage changes can animate safely.
				if ( grid?.classList.contains( 'is-ready' ) ) {
					inner.removeAttribute( 'data-meh-pending' );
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
				inner
					.querySelectorAll( '.meh-stepper__description' )
					.forEach( ( item ) => resizeObserver.observe( item ) );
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
				const entry = playbackState.get( ref );
				if ( entry ) {
					resetPlayback( entry );
					playbackState.delete( ref );
				}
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

			if ( ! context.autoplay || context.total < 2 ) {
				return;
			}

			const { ref } = getElement();

			let entry = playbackState.get( ref );
			if ( ! entry ) {
				entry = {
					stageIndex: -1,
					animation: null,
					timer: null,
					startedAt: 0,
					elapsed: 0,
				};
				playbackState.set( ref, entry );
			}

			if (
				context.stoppedByUser ||
				context.reducedMotion ||
				! context.isWide
			) {
				resetPlayback( entry );
				return;
			}

			const currentIndex = context.activeIndex;
			if ( entry.stageIndex !== currentIndex ) {
				resetPlayback( entry );
			}

			const rawInterval = Number( context.autoplayInterval ) || 5000;
			const interval = Math.max(
				MIN_INTERVAL_MS,
				Math.min( MAX_INTERVAL_MS, rawInterval )
			);

			if (
				! context.inView ||
				context.pageHidden ||
				context.isHovered ||
				context.hasFocus
			) {
				pausePlayback( entry, interval );
				return;
			}

			if ( entry.timer ) {
				return;
			}

			const remaining = Math.max( 0, interval - entry.elapsed );

			// The final stage has no outgoing connector. CSS supplies the
			// starting transform for the current layout and reading direction.
			if ( entry.animation && entry.stageIndex === currentIndex ) {
				entry.animation.play();
			} else {
				const connectors = ref.querySelectorAll(
					'.meh-stepper__progress'
				);
				entry.stageIndex = currentIndex;
				entry.animation =
					connectors[ currentIndex ]?.animate?.(
						[ { transform: 'none' } ],
						{ duration: interval, fill: 'forwards' }
					) || null;
				if ( entry.animation && entry.elapsed > 0 ) {
					entry.animation.currentTime = entry.elapsed;
				}
			}

			entry.startedAt = performance.now();
			entry.timer = window.setTimeout(
				withScope( () => {
					entry.timer = null;
					entry.elapsed = 0;
					context.activeIndex = ( currentIndex + 1 ) % context.total;
				} ),
				remaining
			);
		},
	},
} );
