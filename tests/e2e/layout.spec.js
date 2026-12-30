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
