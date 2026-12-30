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
					triggers?.[ nextIndex ]?.focus();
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
			getContext().ready = true;
			if ( ! getContext().autoplay ) {
				return;
			}

			const context = getContext();
			const mediaQuery = window.matchMedia(
				'(prefers-reduced-motion: reduce)'
			);
			context.reducedMotion = mediaQuery.matches;
			const { ref } = getElement();
			context.isHovered = ref.matches( ':hover' );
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
			if ( window.IntersectionObserver ) {
				observer = new window.IntersectionObserver(
					withScope( ( entries ) => {
						context.inView =
							entries[ entries.length - 1 ].isIntersecting;
					} )
				);
				observer.observe( ref.querySelector( '.meh-stepper__grid' ) );
			} else {
				context.inView = true;
			}

			return () => {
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

		manageAutoplay() {
			const context = getContext();

			if (
				! context.autoplay ||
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
