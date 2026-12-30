const { test, expect } = require( '@playwright/test' );

const DEMO_PATH = process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/';

for ( const width of [ 390, 1280 ] ) {
	test( `only the active demo image loads initially at ${ width }px`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 900 } );
		const requests = new Set();
		page.on( 'request', ( request ) => {
			if ( request.resourceType() === 'image' ) {
				requests.add( request.url() );
			}
		} );
		await page.goto( DEMO_PATH );
		const root = page.locator( '.wp-block-meh-journey-stepper' ).first();
		const images = root.locator( '.meh-stepper__media img' );
		await expect( images ).toHaveCount( 4 );
		await root.scrollIntoViewIfNeeded();
		await expect( root.locator( '.meh-stepper__grid' ) ).toHaveClass(
			/is-ready/
		);
		await images.first().evaluate( ( image ) => image.decode() );
		const sources = await images.evaluateAll( ( items ) =>
			items.map( ( item ) => ( {
				candidates: item.srcset
					.split( ',' )
					.map( ( src ) => src.trim().split( ' ' )[ 0 ] ),
				sizes: item.sizes,
				loading: item.loading,
				width: item.getAttribute( 'width' ),
				height: item.getAttribute( 'height' ),
			} ) )
		);
		for ( const [ index, source ] of sources.entries() ) {
			expect( source.candidates.length ).toBeGreaterThan( 1 );
			expect( source.sizes ).toContain( '(min-width: 56rem) 56vw' );
			expect( Number( source.width ) ).toBeGreaterThan( 0 );
			expect( Number( source.height ) ).toBeGreaterThan( 0 );
			expect( source.loading ).toBe( index === 0 ? 'eager' : 'lazy' );
			expect(
				source.candidates.some( ( url ) => requests.has( url ) )
			).toBe( index === 0 );
		}

		// WordPress core's content-level loading optimization promotes the
		// leading active image to fetchpriority="high" while leaving lazy
		// inactive images untouched.
		await expect( images.first() ).toHaveAttribute(
			'fetchpriority',
			'high'
		);
		for ( let i = 1; i < sources.length; i++ ) {
			await expect( images.nth( i ) ).not.toHaveAttribute(
				'fetchpriority',
				'high'
			);
		}

		await root.locator( '.meh-stepper__trigger' ).nth( 1 ).click();
		const selected = images.nth( 1 );
		await expect( selected ).toBeVisible();
		// A lazy image can become visible before the browser selects its source.
		await expect( selected ).toHaveJSProperty( 'complete', true );
		await selected.evaluate( ( image ) => image.decode() );
		expect(
			sources[ 1 ].candidates.some( ( url ) => requests.has( url ) )
		).toBe( true );
	} );
}
