const { test, expect } = require( '@playwright/test' );

const DEMO_PATH = process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/';

// Leave room above the section for the pointer to leave without scrolling away.
async function showStepper( root ) {
	await root.evaluate( ( el ) =>
		window.scrollBy( 0, el.getBoundingClientRect().top - 24 )
	);
}

test.describe( 'Customer Journey Stepper', () => {
	test( 'click and keyboard navigation update ARIA, classes, focus, and synced media', async ( {
		page,
	} ) => {
		await page.goto( DEMO_PATH );

		const stepper = page.locator( '.wp-block-meh-journey-stepper' ).first();
		const stages = stepper.locator( '.meh-stepper__stage' );
		const triggers = stepper.locator( '.meh-stepper__trigger' );
		const descriptions = stepper.locator( '.meh-stepper__description' );
		const mediaPanels = stepper.locator( '.meh-stepper__media' );

		await expect( stages ).toHaveCount( 4 );

		// Initial SSR + hydrated state: stage 0 active, stages 1..3 upcoming.
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
		await expect( stages.nth( 1 ) ).toHaveClass( /\bis-upcoming\b/ );
		await expect( triggers.nth( 0 ) ).toHaveAccessibleName(
			'Capture and enrich signals'
		);
		await expect( triggers.nth( 0 ) ).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect( triggers.nth( 0 ) ).toHaveAttribute(
			'aria-current',
			'step'
		);
		await expect( triggers.nth( 0 ) ).toHaveAttribute(
			'aria-describedby',
			/-desc-0$/
		);
		await expect( triggers.nth( 0 ) ).toHaveAttribute(
			'aria-controls',
			/desc-0 .*panel-0/
		);
		await expect( triggers.nth( 1 ) ).toHaveAttribute(
			'aria-expanded',
			'false'
		);
		await expect( triggers.nth( 1 ) ).not.toHaveAttribute(
			'aria-current',
			/.+/
		);
		await expect( triggers.nth( 1 ) ).toHaveAttribute(
			'aria-describedby',
			/-status-1$/
		);
		await expect(
			stages.nth( 1 ).locator( '[id$="-status-1"]' )
		).toHaveText( 'Upcoming step.' );
		await expect( descriptions.nth( 0 ) ).toBeVisible();
		await expect( descriptions.nth( 1 ) ).toBeHidden();
		await expect( mediaPanels.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
		// Region landmark uses only the stage label.
		await expect(
			stepper.getByRole( 'region', {
				name: 'Capture and enrich signals',
				exact: true,
			} )
		).toBeVisible();

		// Click stage 3's outer padding area (outside the heading text) to confirm
		// the full .meh-stepper__stage row acts as the click target.
		await stages.nth( 2 ).click( { position: { x: 4, y: 4 } } );
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-complete\b/ );
		await expect( stages.nth( 1 ) ).toHaveClass( /\bis-complete\b/ );
		await expect( stages.nth( 2 ) ).toHaveClass( /\bis-active\b/ );
		await expect( stages.nth( 3 ) ).toHaveClass( /\bis-upcoming\b/ );
		await expect( triggers.nth( 2 ) ).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect( triggers.nth( 2 ) ).toHaveAttribute(
			'aria-current',
			'step'
		);
		await expect( triggers.nth( 2 ) ).toHaveAttribute(
			'aria-describedby',
			/-desc-2$/
		);
		await expect( triggers.nth( 0 ) ).not.toHaveAttribute(
			'aria-current',
			/.+/
		);
		await expect( triggers.nth( 0 ) ).toHaveAttribute(
			'aria-describedby',
			/-status-0$/
		);
		await expect(
			stages.nth( 0 ).locator( '[id$="-status-0"]' )
		).toHaveText( 'Completed step.' );
		await expect(
			stages.nth( 3 ).locator( '[id$="-status-3"]' )
		).toHaveText( 'Upcoming step.' );
		await expect( descriptions.nth( 2 ) ).toBeVisible();
		await expect( descriptions.nth( 0 ) ).toBeHidden();
		await expect( mediaPanels.nth( 2 ) ).toHaveClass( /\bis-active\b/ );

		// ArrowDown moves focus to index 3 without auto-expanding; Enter activates it.
		await triggers.nth( 2 ).press( 'ArrowDown' );
		await expect( triggers.nth( 3 ) ).toBeFocused();
		await expect( stages.nth( 2 ) ).toHaveClass( /\bis-active\b/ );
		await triggers.nth( 3 ).press( 'Enter' );
		await expect( stages.nth( 3 ) ).toHaveClass( /\bis-active\b/ );
		await expect( mediaPanels.nth( 3 ) ).toHaveClass( /\bis-active\b/ );

		// ArrowDown from last stage wraps focus cyclically to index 0; Space activates.
		await triggers.nth( 3 ).press( 'ArrowDown' );
		await expect( triggers.nth( 0 ) ).toBeFocused();
		await triggers.nth( 0 ).press( 'Space' );
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );

		// ArrowUp from first stage wraps focus cyclically to last stage (index 3).
		await triggers.nth( 0 ).press( 'ArrowUp' );
		await expect( triggers.nth( 3 ) ).toBeFocused();

		// Home jumps focus to stage 0; End jumps focus to stage 3.
		await triggers.nth( 3 ).press( 'Home' );
		await expect( triggers.nth( 0 ) ).toBeFocused();

		await triggers.nth( 0 ).press( 'End' );
		await expect( triggers.nth( 3 ) ).toBeFocused();

		// RTL flips horizontal arrows so ArrowLeft moves forward and ArrowRight moves back.
		await triggers.nth( 3 ).press( 'Home' );
		await expect( triggers.nth( 0 ) ).toBeFocused();
		await stepper.evaluate( ( el ) => {
			el.dir = 'rtl';
		} );
		await triggers.nth( 0 ).press( 'ArrowLeft' );
		await expect( triggers.nth( 1 ) ).toBeFocused();
		await triggers.nth( 1 ).press( 'ArrowRight' );
		await expect( triggers.nth( 0 ) ).toBeFocused();
	} );

	test( 'makes inactive descriptions inert immediately so Shift+Tab never traps or loses focus', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.goto( DEMO_PATH );

		const stepper = page.locator( '.wp-block-meh-journey-stepper' ).first();
		const triggers = stepper.locator( '.meh-stepper__trigger' );
		const descriptions = stepper.locator( '.meh-stepper__description' );

		await expect( stepper.locator( '.meh-stepper__grid' ) ).toHaveClass(
			/\bis-ready\b/
		);

		// Add links to the first two descriptions to verify tab order on switch.
		await stepper.evaluate( ( root ) => {
			const paragraphs = root.querySelectorAll(
				'.meh-stepper__description p'
			);
			[ 0, 1 ].forEach( ( idx ) => {
				const link = document.createElement( 'a' );
				link.href = `#stage-${ idx + 1 }-link`;
				link.textContent = `Stage ${ idx + 1 } link`;
				paragraphs[ idx ].append( ' ', link );
			} );
		} );

		await expect( descriptions.nth( 0 ) ).not.toHaveAttribute( 'inert' );
		await expect( descriptions.nth( 1 ) ).toHaveAttribute( 'inert' );
		await expect( descriptions.nth( 2 ) ).toHaveAttribute( 'inert' );
		await expect( descriptions.nth( 3 ) ).toHaveAttribute( 'inert' );

		await triggers.nth( 0 ).focus();
		await page.keyboard.press( 'ArrowDown' );
		await expect( triggers.nth( 1 ) ).toBeFocused();
		await page.keyboard.press( 'Enter' );
		await expect( descriptions.nth( 0 ) ).toHaveAttribute( 'inert' );
		await expect( descriptions.nth( 1 ) ).not.toHaveAttribute( 'inert' );

		// Immediately Shift+Tab: must skip stage 0's inert link and hit trigger 0.
		await page.keyboard.press( 'Shift+Tab' );
		await expect( triggers.nth( 0 ) ).toBeFocused();
		await page.waitForTimeout( 350 );
		await expect( triggers.nth( 0 ) ).toBeFocused();

		// Tab from stage 1's trigger reaches the active description's link.
		await triggers.nth( 1 ).focus();
		await page.keyboard.press( 'Tab' );
		await expect(
			descriptions.nth( 1 ).getByRole( 'link', { name: 'Stage 2 link' } )
		).toBeFocused();
	} );

	test( 'arrow navigation keeps static button labels and updates aria-describedby on activation', async ( {
		page,
	} ) => {
		await page.goto( DEMO_PATH );
		const stepper = page.locator( '.wp-block-meh-journey-stepper' ).first();
		const buttons = stepper.locator( '.meh-stepper__trigger' );

		await buttons.nth( 1 ).evaluate( ( button ) => {
			button.addEventListener( 'focus', () => {
				const describedId = button.getAttribute( 'aria-describedby' );
				window.focusStatus = {
					label: button
						.querySelector( '.meh-stepper__label' )
						?.textContent.trim(),
					expanded: button.getAttribute( 'aria-expanded' ),
					current: button.getAttribute( 'aria-current' ),
					description: describedId
						? document.getElementById( describedId )?.textContent
						: null,
				};
			} );
		} );

		await buttons.first().press( 'ArrowDown' );
		await expect( buttons.nth( 1 ) ).toBeFocused();
		expect( await page.evaluate( () => window.focusStatus ) ).toEqual( {
			label: 'Evaluate readiness in real time',
			expanded: 'false',
			current: null,
			description: 'Upcoming step.',
		} );

		// Activating updates aria-expanded, aria-current, and aria-describedby
		// to the stage description without mutating the button's accessible name.
		await buttons.nth( 1 ).press( 'Enter' );
		await expect( buttons.nth( 1 ) ).toHaveAccessibleName(
			'Evaluate readiness in real time'
		);
		await expect( buttons.nth( 1 ) ).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect( buttons.nth( 1 ) ).toHaveAttribute(
			'aria-current',
			'step'
		);
		await expect( buttons.nth( 1 ) ).toHaveAttribute(
			'aria-describedby',
			/-desc-1$/
		);
	} );

	test( 'autoplay advances, pauses on hover and focus, and stops permanently after user interaction', async ( {
		page,
	} ) => {
		await page.goto( DEMO_PATH );

		const autoplayStepper = page
			.locator( '.wp-block-meh-journey-stepper' )
			.nth( 1 );
		const stages = autoplayStepper.locator( '.meh-stepper__stage' );
		const triggers = autoplayStepper.locator( '.meh-stepper__trigger' );

		const { autoplayInterval } = JSON.parse(
			await autoplayStepper.getAttribute( 'data-wp-context' )
		);
		test.setTimeout( autoplayInterval * 5 + 15000 );
		await showStepper( autoplayStepper );
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );

		// Hovering the outer section header outside the grid does not pause autoplay.
		await autoplayStepper.locator( '.meh-stepper__header' ).hover();

		// Wait for first automatic advance to stage 1.
		await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/, {
			timeout: autoplayInterval + 2000,
		} );

		// Hover pauses autoplay beyond one full interval.
		await triggers.nth( 1 ).hover();
		await page.waitForTimeout( autoplayInterval + 400 );
		await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/ );

		// Focus inside also keeps autoplay paused after mouse leaves.
		await triggers.nth( 1 ).focus();
		await page.mouse.move( 0, 0 );
		await page.waitForTimeout( autoplayInterval + 400 );
		await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/ );

		// Blur out so autoplay resumes and advances to stage 2.
		await triggers.nth( 1 ).blur();
		await expect( stages.nth( 2 ) ).toHaveClass( /\bis-active\b/, {
			timeout: autoplayInterval + 2000,
		} );

		// Manual click permanently stops autoplay even after moving pointer and focus away.
		await triggers.nth( 0 ).click();
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
		await triggers.nth( 0 ).blur();
		await page.mouse.move( 0, 0 );
		await page.waitForTimeout( autoplayInterval + 400 );
		await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
	} );

	test( 'focus leaving a hovered block does not restart autoplay', async ( {
		page,
	} ) => {
		await page.goto( DEMO_PATH );
		const root = page.locator( '.wp-block-meh-journey-stepper' ).nth( 1 );
		const { autoplayInterval } = JSON.parse(
			await root.getAttribute( 'data-wp-context' )
		);
		await showStepper( root );
		await root.locator( '.meh-stepper__trigger' ).first().hover();
		const trigger = root.locator( '.meh-stepper__trigger' ).first();
		await trigger.focus();
		await trigger.blur();
		await page.waitForTimeout( autoplayInterval + 400 );
		await expect( trigger ).toHaveAttribute( 'aria-expanded', 'true' );
		await page.mouse.move( 0, 0 );
		await expect( trigger ).toHaveAttribute( 'aria-expanded', 'false', {
			timeout: autoplayInterval + 2000,
		} );
	} );

	test( 'waits for the grid to enter the viewport and pauses in hidden tabs', async ( {
		page,
	} ) => {
		await page.goto( DEMO_PATH );
		const root = page.locator( '.wp-block-meh-journey-stepper' ).nth( 1 );
		const first = root.locator( '.meh-stepper__trigger' ).first();
		const { autoplayInterval } = JSON.parse(
			await root.getAttribute( 'data-wp-context' )
		);
		const setHidden = ( hidden ) =>
			page.evaluate( ( value ) => {
				Object.defineProperty( document, 'hidden', {
					configurable: true,
					value,
				} );
				document.dispatchEvent(
					new window.Event( 'visibilitychange' )
				);
			}, hidden );
		await expect(
			root.locator( '.meh-stepper__grid' )
		).not.toBeInViewport();
		await page.waitForTimeout( autoplayInterval + 300 );
		await expect( first ).toHaveAttribute( 'aria-expanded', 'true' );

		await setHidden( true );
		await showStepper( root );
		await page.waitForTimeout( autoplayInterval + 300 );
		await expect( first ).toHaveAttribute( 'aria-expanded', 'true' );
		await setHidden( false );
		await expect( first ).toHaveAttribute( 'aria-expanded', 'false', {
			timeout: autoplayInterval + 2000,
		} );
	} );

	test.describe( 'reduced motion', () => {
		test.use( { reducedMotion: 'reduce' } );

		test( 'prevents autoplay from advancing when prefers-reduced-motion is active', async ( {
			page,
		} ) => {
			await page.goto( DEMO_PATH );

			const autoplayStepper = page
				.locator( '.wp-block-meh-journey-stepper' )
				.nth( 1 );
			const stages = autoplayStepper.locator( '.meh-stepper__stage' );

			await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
			await showStepper( autoplayStepper );
			await expect(
				autoplayStepper.locator( '.meh-stepper__progress:visible' )
			).toHaveCount( 0 );
			const { autoplayInterval } = JSON.parse(
				await autoplayStepper.getAttribute( 'data-wp-context' )
			);
			await page.waitForTimeout( autoplayInterval + 500 );
			await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );
		} );

		test( 'disables all CSS transitions on keyboard navigation under reduced motion', async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 1280, height: 900 } );
			await page.goto( DEMO_PATH );

			const stepper = page
				.locator( '.wp-block-meh-journey-stepper' )
				.first();
			const grid = stepper.locator( '.meh-stepper__grid' );
			await expect( grid ).toHaveClass( /\bis-ready\b/ );

			await grid.evaluate( ( el ) => {
				window.__mehTransitionRuns = [];
				el.addEventListener( 'transitionrun', ( event ) => {
					window.__mehTransitionRuns.push( {
						className: event.target.className,
						propertyName: event.propertyName,
					} );
				} );
			} );

			const triggers = stepper.locator( '.meh-stepper__trigger' );
			await triggers.nth( 0 ).focus();
			await page.keyboard.press( 'ArrowDown' );
			await expect( triggers.nth( 1 ) ).toBeFocused();
			await page.keyboard.press( 'Enter' );
			await expect( triggers.nth( 1 ) ).toHaveAttribute(
				'aria-expanded',
				'true'
			);
			await page.waitForTimeout( 100 );

			const { runs, nonZeroDurations } = await grid.evaluate( ( el ) => {
				const nodes = el.querySelectorAll(
					'.meh-stepper__stage, .meh-stepper__connector, .meh-stepper__description, .meh-stepper__trigger, .meh-stepper__number, .meh-stepper__label, .meh-stepper__media'
				);
				const found = [];
				for ( const node of nodes ) {
					const durations = window
						.getComputedStyle( node )
						.transitionDuration.split( ',' )
						.map( ( value ) => parseFloat( value ) || 0 );
					if ( durations.some( ( seconds ) => seconds > 0 ) ) {
						found.push( {
							className: node.className,
							transition:
								window.getComputedStyle( node ).transition,
						} );
					}
				}
				return {
					runs: window.__mehTransitionRuns,
					nonZeroDurations: found,
				};
			} );

			expect( runs ).toEqual( [] );
			expect( nonZeroDurations ).toEqual( [] );
		} );
	} );

	test( 'restricts desktop transitions to transform and opacity only', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.goto( DEMO_PATH );

		const grid = page.locator( '.meh-stepper__grid' ).first();
		await expect( grid ).toHaveClass( /\bis-ready\b/ );

		const disallowed = await grid.evaluate( ( el ) => {
			const allowed = new Set( [ 'none', 'transform', 'opacity' ] );
			const nodes = el.querySelectorAll( '*' );
			const bad = [];
			for ( const node of nodes ) {
				const style = window.getComputedStyle( node );
				const props = style.transitionProperty
					.split( ',' )
					.map( ( value ) => value.trim() );
				const durations = style.transitionDuration
					.split( ',' )
					.map( ( value ) => parseFloat( value ) || 0 );
				props.forEach( ( prop, index ) => {
					const duration = durations[ index % durations.length ];
					if ( duration > 0 && ! allowed.has( prop ) ) {
						bad.push( {
							className: node.className,
							prop,
							duration,
						} );
					}
				} );
			}
			return bad;
		} );

		expect( disallowed ).toEqual( [] );
	} );

	test.describe( 'progressive enhancement without JavaScript', () => {
		test.use( { javaScriptEnabled: false } );

		test( 'renders every stage heading, description, and image visibly in order', async ( {
			page,
		} ) => {
			await page.goto( DEMO_PATH );

			const stepper = page
				.locator( '.wp-block-meh-journey-stepper' )
				.first();
			const stages = stepper.locator( '.meh-stepper__stage' );
			const descriptions = stepper.locator( '.meh-stepper__description' );
			const images = stepper.locator( '.meh-stepper__media img' );

			await expect( stages ).toHaveCount( 4 );
			await expect( descriptions ).toHaveCount( 4 );
			await expect( images ).toHaveCount( 4 );

			for ( let i = 0; i < 4; i++ ) {
				await expect( stages.nth( i ) ).toBeVisible();
				await expect( descriptions.nth( i ) ).toBeVisible();
				await expect( descriptions.nth( i ) ).not.toHaveAttribute(
					'inert'
				);
				await expect( images.nth( i ) ).toBeVisible();
				await expect(
					stepper.locator( '.meh-stepper__trigger' ).nth( i )
				).not.toHaveAttribute( 'aria-expanded', /.+/ );
				await expect(
					stepper.locator( '.meh-stepper__trigger' ).nth( i )
				).not.toHaveAttribute( 'aria-current', /.+/ );
				await expect(
					stepper.locator( '.meh-stepper__trigger' ).nth( i )
				).not.toHaveAttribute( 'aria-describedby', /.+/ );
			}
		} );
	} );

	test.describe( 'failed or delayed script recovery', () => {
		for ( const width of [ 1280, 390 ] ) {
			test( `reveals all stages when view.js fails to download at ${ width }px`, async ( {
				page,
			} ) => {
				await page.setViewportSize( { width, height: 900 } );
				await page.route( '**/journey-stepper/view.js*', ( route ) =>
					route.abort( 'failed' )
				);
				await page.goto( DEMO_PATH );

				const stepper = page
					.locator( '.wp-block-meh-journey-stepper' )
					.first();
				const inner = stepper.locator( '.meh-stepper__inner' );
				const grid = stepper.locator( '.meh-stepper__grid' );
				const triggers = stepper.locator( '.meh-stepper__trigger' );
				const descriptions = stepper.locator(
					'.meh-stepper__description'
				);
				const mediaPanels = stepper.locator( '.meh-stepper__media' );

				// After load + 500ms grace period, the pending attribute clears
				// and all four stages become readable in document order.
				await expect( inner ).not.toHaveAttribute(
					'data-meh-pending',
					/.*/,
					{ timeout: 5000 }
				);
				await expect( grid ).not.toHaveClass( /\bis-ready\b/ );

				for ( let i = 0; i < 4; i++ ) {
					await expect( triggers.nth( i ) ).toBeDisabled();
					await expect( triggers.nth( i ) ).not.toHaveAttribute(
						'aria-expanded',
						/.+/
					);
					await expect( descriptions.nth( i ) ).toBeVisible();
					await expect( descriptions.nth( i ) ).not.toHaveAttribute(
						'inert'
					);
					await expect( mediaPanels.nth( i ) ).toBeVisible();
				}
			} );
		}

		test( 'preserves the compact layout while view.js is delayed and hydrates cleanly', async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 1280, height: 900 } );
			let release;
			const gate = new Promise( ( resolve ) => {
				release = resolve;
			} );
			await page.route(
				'**/journey-stepper/view.js*',
				async ( route ) => {
					await gate;
					await route.continue();
				}
			);

			await page.goto( DEMO_PATH, { waitUntil: 'commit' } );
			const stepper = page
				.locator( '.wp-block-meh-journey-stepper' )
				.first();
			const inner = stepper.locator( '.meh-stepper__inner' );
			const grid = stepper.locator( '.meh-stepper__grid' );
			const descriptions = stepper.locator( '.meh-stepper__description' );

			await expect( inner ).toHaveAttribute( 'data-meh-pending', '' );
			await expect( grid ).not.toHaveClass( /\bis-ready\b/ );
			await expect( descriptions.nth( 0 ) ).toBeVisible();
			await expect( descriptions.nth( 1 ) ).toBeHidden();

			await page.waitForTimeout( 1100 );
			await expect( inner ).toHaveAttribute( 'data-meh-pending', '' );

			release();
			await expect( grid ).toHaveClass( /\bis-ready\b/ );
			await expect(
				stepper.locator( '.meh-stepper__trigger' ).nth( 0 )
			).toBeEnabled();
		} );

		test( 'leaves fallback content expanded if view.js arrives after pending expires', async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 1280, height: 900 } );
			let release;
			const gate = new Promise( ( resolve ) => {
				release = resolve;
			} );
			await page.route(
				'**/journey-stepper/view.js*',
				async ( route ) => {
					await gate;
					await route.continue();
				}
			);

			await page.goto( DEMO_PATH, { waitUntil: 'commit' } );
			const stepper = page
				.locator( '.wp-block-meh-journey-stepper' )
				.first();
			const inner = stepper.locator( '.meh-stepper__inner' );
			const grid = stepper.locator( '.meh-stepper__grid' );
			const descriptions = stepper.locator( '.meh-stepper__description' );

			await expect( inner ).toHaveAttribute( 'data-meh-pending', '' );
			// Simulate the pending ceiling expiring before a stalled module returns.
			await inner.evaluate( ( el ) =>
				el.removeAttribute( 'data-meh-pending' )
			);
			await expect( descriptions.nth( 1 ) ).toBeVisible();

			release();
			await page.waitForLoadState( 'networkidle' );
			await page.waitForTimeout( 300 );

			await expect( grid ).not.toHaveClass( /\bis-ready\b/ );
			for ( let i = 0; i < 4; i++ ) {
				await expect( descriptions.nth( i ) ).toBeVisible();
			}
		} );
	} );
} );

test( 'autoplay progress stops when a stage is selected from the keyboard', async ( {
	page,
} ) => {
	await page.goto( DEMO_PATH );
	const roots = page.locator( '.wp-block-meh-journey-stepper' );
	await expect(
		roots.first().locator( '.meh-stepper__progress' )
	).toHaveCount( 0 );
	const root = roots.nth( 1 );
	const { total } = JSON.parse(
		await root.getAttribute( 'data-wp-context' )
	);
	await showStepper( root );
	const progress = root.locator( '.meh-stepper__progress' );
	await expect( progress ).toHaveCount( total - 1 );
	const animationCount = () =>
		progress.evaluateAll(
			( fills ) =>
				fills.flatMap( ( fill ) => fill.getAnimations() ).length
		);
	await expect.poll( animationCount ).toBe( 1 );
	await expect( root.getByRole( 'button' ) ).toHaveCount( total );
	const first = root.locator( '.meh-stepper__trigger' ).first();
	await first.press( 'Space' );
	await expect( progress.first() ).toBeHidden();
	await first.blur();
	await expect.poll( animationCount ).toBe( 0 );
} );

test( 'hovering pauses autoplay progress in place and resumes from the remaining time', async ( {
	page,
} ) => {
	await page.goto( DEMO_PATH );
	const root = page.locator( '.wp-block-meh-journey-stepper' ).nth( 1 );
	const { autoplayInterval } = JSON.parse(
		await root.getAttribute( 'data-wp-context' )
	);
	await showStepper( root );
	await page.mouse.move( 1, 1 );

	const firstProgress = root.locator( '.meh-stepper__progress' ).first();
	const stages = root.locator( '.meh-stepper__stage' );

	// Let autoplay run roughly halfway so the progress line is clearly filled.
	await page.waitForTimeout( Math.round( autoplayInterval * 0.45 ) );
	await root.locator( '.meh-stepper__trigger' ).first().hover();

	const pausedState = await firstProgress.evaluate( ( el ) => {
		const anim = el.getAnimations()[ 0 ];
		return {
			playState: anim?.playState,
			height: el.getBoundingClientRect().height,
		};
	} );
	expect( pausedState.playState ).toBe( 'paused' );
	expect( pausedState.height ).toBeGreaterThan( 10 );

	// Progress holds steady while hovered instead of snapping back to zero.
	await page.waitForTimeout( 800 );
	const stillPaused = await firstProgress.evaluate( ( el ) => ( {
		playState: el.getAnimations()[ 0 ]?.playState,
		height: el.getBoundingClientRect().height,
	} ) );
	expect( stillPaused.playState ).toBe( 'paused' );
	expect( stillPaused.height ).toBeCloseTo( pausedState.height, 0 );

	// Leaving the grid resumes from the held position and advances sooner than a full interval.
	const resumedAt = Date.now();
	await page.mouse.move( 1, 1 );
	await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/, {
		timeout: Math.round( autoplayInterval * 0.85 ),
	} );
	expect( Date.now() - resumedAt ).toBeLessThan( autoplayInterval * 0.85 );
} );
