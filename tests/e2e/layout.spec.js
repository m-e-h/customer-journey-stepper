const { test, expect } = require( '@playwright/test' );

const DEMO_PATH = process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/';

for ( const width of [ 390, 1280 ] ) {
	test( `autoplay keeps controls and media stationary at ${ width }px`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 900 } );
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
		const positions = () =>
			grid.evaluate( ( element ) =>
				[
					element,
					...element.querySelectorAll( '.meh-stepper__trigger' ),
					element.querySelector( '.meh-stepper__media.is-active' ),
				].map( ( item ) => {
					const {
						x,
						y,
						width: w,
						height,
					} = item.getBoundingClientRect();
					return [ x, y, w, height ];
				} )
			);
		const baseline = await positions();
		const connectors = grid.locator( '.meh-stepper__connector' );
		await expect( connectors ).toHaveCount( total - 1 );
		const fill = connectors.first().locator( '.meh-stepper__progress' );
		await expect( fill ).toBeVisible();
		const vertical = width === 1280;
		const start = vertical ? 'y' : 'x';
		const size = vertical ? 'height' : 'width';
		const badges = grid.locator( '.meh-stepper__number' );
		const first = await badges.first().boundingBox();
		const next = await badges.nth( 1 ).boundingBox();
		const track = await connectors.first().boundingBox();
		const progress = await fill.boundingBox();
		expect( track[ start ] ).toBeCloseTo(
			first[ start ] + first[ size ],
			0
		);
		expect( track[ start ] + track[ size ] ).toBeCloseTo(
			next[ start ],
			0
		);
		expect( progress[ start ] ).toBeCloseTo( track[ start ], 0 );
		expect( progress[ size ] ).toBeGreaterThan( 0 );
		expect( progress[ size ] ).toBeLessThan( track[ size ] );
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
			expect( await positions() ).toEqual( baseline );
			await expect(
				grid.locator( '.meh-stepper__description:visible' )
			).toHaveCount( 1 );
		}
		expect( await page.evaluate( () => window.stepperShifts ) ).toEqual(
			[]
		);
	} );
}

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
