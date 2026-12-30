/**
 * Shared React context for coordinating active stage preview between the
 * parent `meh/journey-stepper` and child `meh/journey-stage` editor bundles.
 *
 * Stored on `window` so separate webpack entrypoints share the exact same
 * React context reference (both use the same externalized `@wordpress/element`).
 */
import { createContext } from '@wordpress/element';

const CONTEXT_KEY = '__mehJourneyStepperEditorContext';

export const StepperEditorContext =
	window[ CONTEXT_KEY ] ||
	( window[ CONTEXT_KEY ] = createContext( {
		activeIndex: 0,
		setActiveIndex: () => {},
		stageClientIds: [],
		stageHeadingTag: 'h3',
		stageMenu: null,
		mediaSlot: null,
	} ) );
