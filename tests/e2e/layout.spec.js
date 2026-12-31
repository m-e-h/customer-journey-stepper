const { test, expect } = require( '@playwright/test' );

const DEMO_PATH = process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/';

test( 'autoplay keeps grid and media stationary with zero CLS while stages compact smoothly at 1280px', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 1280, height: 900 } );
	await page.goto( DEMO_PATH );
	const root = page.locator( '.wp-block-meh-journey-stepper' ).nth( 1 );
	const grid = root.locator( '.meh-stepper__grid' );
	await root.evaluate( ( element ) => {
		window.scrollBy( 0, element.getBoundingClientRect().top - 24 );
	} );
	await page.mouse.move( 1, 1 );
	await page.evaluate( () => document.fonts.ready );
	const { total, autoplayInterval } = JSON.parse(
		await root.getAttribute( 'data-wp-context' )
	);
	test.setTimeout( total * 2 * autoplayInterval + 15000 );
	const active = grid.locator( '.is-active .meh-stepper__trigger' );
	const frameRects = () =>
		grid.evaluate( ( element ) =>
			[
				element,
				element.querySelector( '.meh-stepper__media.is-active' ),
			].map( ( item ) => {
				const { x, y, width: w, height } = item.getBoundingClientRect();
				return [ x, y, w, height ];
			} )
		);
	const baseline = await frameRects();
	const connectors = grid.locator( '.meh-stepper__connector' );
	await expect( connectors ).toHaveCount( total - 1 );
	const fill = connectors.first().locator( '.meh-stepper__progress' );
	await expect( fill ).toBeVisible();
	const badges = grid.locator( '.meh-stepper__number' );
	const first = await badges.first().boundingBox();
	const next = await badges.nth( 1 ).boundingBox();
	const third = await badges.nth( 2 ).boundingBox();
	const track = await connectors.first().boundingBox();
	const progress = await fill.boundingBox();
	expect( track.y ).toBeCloseTo( first.y + first.height, 0 );
	expect( track.y + track.height ).toBeCloseTo( next.y, 0 );
	expect( progress.y ).toBeCloseTo( track.y, 0 );
	expect( progress.height ).toBeGreaterThan( 0 );
	expect( progress.height ).toBeLessThan( track.height );
	// Inactive stages stack compactly compared to the expanded active stage.
	expect( third.y - next.y ).toBeLessThan( next.y - first.y );
	await grid.evaluate( ( element ) => {
		window.stepperShifts = [];
		new window.PerformanceObserver( ( list ) => {
			for ( const entry of list.getEntries() ) {
				if (
					! entry.hadRecentInput &&
					entry.sources.some( ( source ) =>
						element.contains( source.node )
					)
				) {
					window.stepperShifts.push( entry.value );
				}
			}
		} ).observe( { type: 'layout-shift' } );
	} );
	for ( let i = 1; i <= total * 2; i++ ) {
		await expect( active ).toHaveAttribute(
			'id',
			new RegExp( `-trigger-${ i % total }$` ),
			{ timeout: autoplayInterval + 2000 }
		);
		// No line extends beyond the last stage while it waits to wrap.
		const current = i % total;
		await expect(
			grid.locator( '.is-active .meh-stepper__progress:visible' )
		).toHaveCount( current === total - 1 ? 0 : 1 );
		await expect(
			grid.locator( '.is-complete .meh-stepper__connector' )
		).toHaveCount( current );
		expect( await frameRects() ).toEqual( baseline );
		await expect(
			grid.locator( '.meh-stepper__description:visible' )
		).toHaveCount( 1 );
	}
	expect( await page.evaluate( () => window.stepperShifts ) ).toEqual( [] );
} );

test( 'narrow layout stacks as an accordion with readable labels, inline media, and no autoplay', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( DEMO_PATH );
	const root = page.locator( '.wp-block-meh-journey-stepper' ).nth( 1 );
	const grid = root.locator( '.meh-stepper__grid' );
	const stages = grid.locator( '.meh-stepper__stage' );
	const labels = grid.locator( '.meh-stepper__label' );
	const triggers = grid.locator( '.meh-stepper__trigger' );

	const { total, autoplayInterval } = JSON.parse(
		await root.getAttribute( 'data-wp-context' )
	);
	test.setTimeout( autoplayInterval * 3 + 15000 );

	await root.evaluate( ( element ) => {
		window.scrollBy( 0, element.getBoundingClientRect().top - 24 );
	} );

	// Every stage label stays visibly rendered (not clipped to 1px) so narrow
	// and 200% zoom users can scan all steps before interacting.
	await expect( labels ).toHaveCount( total );
	for ( let i = 0; i < total; i++ ) {
		const box = await labels.nth( i ).boundingBox();
		expect( box.width ).toBeGreaterThan( 40 );
		expect( box.height ).toBeGreaterThan( 16 );
	}

	// Autoplay and timeline connectors stay off below 52rem.
	await expect(
		grid.locator( '.meh-stepper__connector:visible' )
	).toHaveCount( 0 );
	const animationCount = () =>
		grid
			.locator( '.meh-stepper__progress' )
			.evaluateAll(
				( fills ) =>
					fills.flatMap( ( fill ) => fill.getAnimations() ).length
			);
	expect( await animationCount() ).toBe( 0 );
	await page.waitForTimeout( autoplayInterval + 400 );
	await expect( stages.nth( 0 ) ).toHaveClass( /\bis-active\b/ );

	// Resizing to wide enables autoplay; resizing back stops it cleanly.
	await page.setViewportSize( { width: 1280, height: 900 } );
	await root.evaluate( ( element ) => {
		window.scrollBy( 0, element.getBoundingClientRect().top - 24 );
	} );
	await page.mouse.move( 1, 1 );
	await expect.poll( animationCount ).toBe( 1 );
	await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/, {
		timeout: autoplayInterval + 2000,
	} );

	await page.setViewportSize( { width: 390, height: 844 } );
	await expect.poll( animationCount ).toBe( 0 );
	await page.waitForTimeout( autoplayInterval + 400 );
	await expect( stages.nth( 1 ) ).toHaveClass( /\bis-active\b/ );

	// Selecting stage 2 places its image directly between its description and stage 3.
	await triggers.nth( 1 ).click();
	const activeDesc = stages.nth( 1 ).locator( '.meh-stepper__description' );
	const activeMedia = grid.locator( '.meh-stepper__media.is-active' );
	const nextStage = stages.nth( 2 );
	await expect( activeDesc ).toBeVisible();
	await expect( activeMedia ).toBeVisible();
	await expect(
		grid.locator( '.meh-stepper__description:visible' )
	).toHaveCount( 1 );

	const descBox = await activeDesc.boundingBox();
	const mediaBox = await activeMedia.boundingBox();
	const nextBox = await nextStage.boundingBox();
	expect( mediaBox.y ).toBeGreaterThanOrEqual( descBox.y + descBox.height );
	expect( mediaBox.y + mediaBox.height ).toBeLessThanOrEqual( nextBox.y + 1 );
} );

for ( const width of [ 390, 1024, 1350 ] ) {
	test( `the first panel stays in place while webfonts load at ${ width }px`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 900 } );
		let releaseFonts;
		const fonts = new Promise( ( resolve ) => {
			releaseFonts = resolve;
		} );
		await page.route( '**/*', async ( route ) => {
			if ( route.request().resourceType() === 'font' ) {
				await fonts;
			}
			await route.continue();
		} );
		await page.goto( DEMO_PATH, { waitUntil: 'domcontentloaded' } );
		const grid = page.locator( '.meh-stepper__grid.is-ready' ).first();
		const panel = grid.locator( '.meh-stepper__media.is-active' );
		await expect( panel ).toBeVisible();
		const offset = () =>
			panel.evaluate(
				( el ) =>
					el.getBoundingClientRect().top -
					el.parentElement.getBoundingClientRect().top
			);
		const initial = await offset();
		releaseFonts();
		await page.evaluate( () => document.fonts.ready );
		expect( Math.abs( ( await offset() ) - initial ) ).toBeLessThan( 1 );
	} );
}

for ( const { width, lines, stage } of [
	{ width: 900 },
	{ width: 960 },
	{ width: 1024 },
	{ width: 1280 },
	{ width: 960, lines: 5, stage: 1 },
	{ width: 960, lines: 6, stage: 0 },
	{ width: 1280, lines: 10, stage: 3 },
] ) {
	const copy = lines ? ` with ${ lines } lines in stage ${ stage + 1 }` : '';
	test( `delayed view.js hydration causes zero layout shift at ${ width }px${ copy }`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 1400 } );
		let releaseScript;
		const scriptGate = new Promise( ( resolve ) => {
			releaseScript = resolve;
		} );
		await page.route( '**/journey-stepper/view.js*', async ( route ) => {
			await scriptGate;
			await route.continue();
		} );

		if ( lines ) {
			// Serve the long copy in the first response so the bootstrap measures it.
			await page.route( DEMO_PATH, async ( route ) => {
				const response = await route.fetch();
				const paragraph = new RegExp(
					`(id="meh-stepper-\\d+-desc-${ stage }"[^>]*>\\s*<p>).*?</p>`,
					's'
				);
				const text = Array( lines ).fill( 'More copy' ).join( '<br>' );
				const body = ( await response.text() ).replace(
					paragraph,
					`$1${ text }</p>`
				);
				await route.fulfill( { response, body } );
			} );
		}

		await page.goto( DEMO_PATH, { waitUntil: 'commit' } );
		const sections = page.locator( '.wp-block-meh-journey-stepper' );
		const firstGrid = sections.first().locator( '.meh-stepper__grid' );
		await expect( sections ).toHaveCount( 2 );
		await expect( firstGrid ).toBeVisible();
		await expect(
			sections.nth( 1 ).locator( '.meh-stepper__grid' )
		).toBeVisible();
		await page.evaluate( () => document.fonts.ready );
		await expect( firstGrid ).not.toHaveClass( /\bis-ready\b/ );
		if ( lines ) {
			const paragraph = firstGrid
				.locator( '.meh-stepper__description p' )
				.nth( stage );
			await expect( paragraph.locator( 'br' ) ).toHaveCount( lines - 1 );
		}
		await page.waitForTimeout( 150 );

		const measure = () =>
			page.evaluate( () => {
				const grids = document.querySelectorAll( '.meh-stepper__grid' );
				const blocks = document.querySelectorAll(
					'.wp-block-meh-journey-stepper'
				);
				return {
					gridHeight: grids[ 0 ].getBoundingClientRect().height,
					nextSectionTop: blocks[ 1 ].getBoundingClientRect().top,
					buttonTops: Array.from(
						grids[ 0 ].querySelectorAll( '.meh-stepper__trigger' ),
						( button ) => button.getBoundingClientRect().top
					),
				};
			} );

		const before = await measure();
		await firstGrid.evaluate( ( grid ) => {
			window.__mehHydrationShifts = [];
			grid.addEventListener( 'transitionrun', ( event ) => {
				if (
					event.target.matches(
						'.meh-stepper__connector, .meh-stepper__stage'
					)
				) {
					window.__mehHydrationShifts.push( event.target.className );
				}
			} );
			new window.PerformanceObserver( ( list ) => {
				for ( const entry of list.getEntries() ) {
					if ( ! entry.hadRecentInput ) {
						window.__mehHydrationShifts.push( entry.value );
					}
				}
			} ).observe( { type: 'layout-shift' } );
		} );

		releaseScript();
		await expect( firstGrid ).toHaveClass( /\bis-ready\b/ );
		await page.waitForTimeout( 150 );

		const after = await measure();
		const shifts = await page.evaluate( () => window.__mehHydrationShifts );

		expect( Math.abs( after.gridHeight - before.gridHeight ) ).toBeLessThan(
			1
		);
		expect(
			Math.abs( after.nextSectionTop - before.nextSectionTop )
		).toBeLessThan( 1 );
		expect( after.buttonTops ).toEqual( before.buttonTops );
		expect( shifts ).toEqual( [] );
	} );
}
