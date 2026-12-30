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

		handleKeydown( event ) {
			const context = getContext();
			const { total, index } = context;

			if ( total < 1 ) {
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
			triggers?.[ nextIndex ]?.focus();
		},

		pause() {
			const context = getContext();
			context.isPaused = true;
		},

		resume( event ) {
			const { ref } = getElement();

			if (
				event?.relatedTarget &&
				ref?.contains( event.relatedTarget )
			) {
				return;
			}

			if (
				event?.type === 'mouseleave' &&
				ref?.contains( ref.ownerDocument?.activeElement )
			) {
				return;
			}

			const context = getContext();
			context.isPaused = false;
		},
	},

	callbacks: {
		init() {
			if ( typeof window === 'undefined' || ! window.matchMedia ) {
				return;
			}

			const context = getContext();
			const mediaQuery = window.matchMedia(
				'(prefers-reduced-motion: reduce)'
			);
			context.reducedMotion = mediaQuery.matches;

			const handlePreferenceChange = withScope( ( event ) => {
				context.reducedMotion = event.matches;
			} );

			mediaQuery.addEventListener( 'change', handlePreferenceChange );

			return () => {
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
				context.isPaused ||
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

			const timer = window.setTimeout(
				withScope( () => {
					context.activeIndex = ( currentIndex + 1 ) % context.total;
				} ),
				interval
			);

			return () => window.clearTimeout( timer );
		},
	},
} );
