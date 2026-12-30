const { test, expect } = require( '@playwright/test' );

function luminance( color ) {
	const [ r, g, b ] = color.match( /\d+/g ).map( ( channel ) => {
		const value = Number( channel ) / 255;
		return value <= 0.04045
			? value / 12.92
			: ( ( value + 0.055 ) / 1.055 ) ** 2.4;
	} );
	return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

function contrast( a, b ) {
	const [ light, dark ] = [ luminance( a ), luminance( b ) ].sort(
		( x, y ) => y - x
	);
	return ( light + 0.05 ) / ( dark + 0.05 );
}

test( 'both styles retain contrast when the theme has a pale accent', async ( {
	page,
} ) => {
	await page.goto(
		process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/'
	);
	// Twenty Twenty-Five uses yellow for accent-1.
	await page.addStyleTag( {
		content:
			'.wp-block-meh-journey-stepper { --wp--preset--color--base: #fff; --wp--preset--color--accent-1: #ffee58; }',
	} );
	const steppers = page.locator( '.wp-block-meh-journey-stepper' );
	await expect( steppers ).toHaveCount( 2 );
	for ( const root of await steppers.all() ) {
		await root.locator( '.meh-stepper__trigger' ).nth( 1 ).press( 'Enter' );
		await expect( root.locator( '.is-complete' ).first() ).toBeVisible();
		const colors = await root.evaluate( ( element ) => {
			const read = ( selector ) =>
				window.getComputedStyle( element.querySelector( selector ) );
			const badge = read( '.is-active .meh-stepper__number' );
			return {
				background: window.getComputedStyle( element ).backgroundColor,
				number: badge.color,
				fill: badge.backgroundColor,
				focus: read( '.meh-stepper__trigger:focus-visible' )
					.outlineColor,
				text: Array.from(
					element.querySelectorAll(
						'.meh-stepper__label,.meh-stepper__intro,.is-active .meh-stepper__description'
					),
					( item ) => window.getComputedStyle( item ).color
				),
			};
		} );
		for ( const color of colors.text ) {
			expect(
				contrast( color, colors.background )
			).toBeGreaterThanOrEqual( 4.5 );
		}
		expect( contrast( colors.number, colors.fill ) ).toBeGreaterThanOrEqual(
			4.5
		);
		expect(
			contrast( colors.focus, colors.background )
		).toBeGreaterThanOrEqual( 3 );
	}
} );

test( 'forced colors preserve the focus ring and three distinct states', async ( {
	page,
} ) => {
	await page.emulateMedia( { forcedColors: 'active' } );
	await page.goto(
		process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/'
	);
	for ( const root of await page
		.locator( '.wp-block-meh-journey-stepper' )
		.all() ) {
		const triggers = root.locator( '.meh-stepper__trigger' );
		await triggers.first().press( 'ArrowDown' );
		await expect( triggers.nth( 1 ) ).toBeFocused();
		await expect( triggers.nth( 1 ) ).toHaveCSS( 'outline-style', 'solid' );
		await expect( triggers.nth( 1 ) ).toHaveCSS( 'outline-width', '3px' );
		await expect(
			root.locator( '.is-complete .meh-stepper__check' )
		).toBeVisible();
		const fills = await root
			.locator( '.meh-stepper__number' )
			.evaluateAll( ( badges ) =>
				badges.map(
					( item ) => window.getComputedStyle( item ).backgroundColor
				)
			);
		expect( fills[ 1 ] ).not.toBe( fills[ 2 ] );
	}
} );
