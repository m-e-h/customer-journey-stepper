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
		await triggers.nth( 1 ).press( 'Enter' );
		await expect( triggers.nth( 1 ) ).toHaveAttribute(
			'aria-expanded',
			'true'
		);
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

test( 'custom color and typography block supports adapt cleanly without breaking hierarchy', async ( {
	page,
} ) => {
	await page.goto(
		process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/'
	);
	const root = page.locator( '.wp-block-meh-journey-stepper' ).first();
	await root.locator( '.meh-stepper__trigger' ).nth( 1 ).press( 'Enter' );

	const measureTypography = () =>
		root.evaluate( ( el ) => {
			const px = ( sel, prop ) =>
				parseFloat(
					window.getComputedStyle( el.querySelector( sel ) )[ prop ]
				);
			return {
				heading: px( '.meh-stepper__heading', 'fontSize' ),
				label: px( '.meh-stepper__stage-heading', 'fontSize' ),
				intro: px( '.meh-stepper__intro', 'fontSize' ),
				desc: px( '.meh-stepper__description', 'fontSize' ),
				introLH: px( '.meh-stepper__intro', 'lineHeight' ),
				descLH: px( '.meh-stepper__description', 'lineHeight' ),
			};
		} );

	const before = await measureTypography();
	await root.evaluate( ( el ) => {
		el.classList.add( 'has-background', 'has-text-color' );
		el.style.backgroundColor = '#3b0764';
		el.style.color = '#ffffff';
		el.style.fontSize = '24px';
		el.style.lineHeight = '2';
	} );

	const after = await measureTypography();
	// Section heading and intro stick to their theme/preset styles; stages
	// scale and inherit line-height from the block's typography supports.
	expect( after.heading ).toBeCloseTo( before.heading, 1 );
	expect( after.intro ).toBeCloseTo( before.intro, 1 );
	expect( after.introLH ).toBeCloseTo( before.introLH, 1 );
	expect( after.label ).toBeGreaterThan( before.label );
	expect( after.desc ).toBeCloseTo( 24, 1 );
	expect( after.label ).toBeGreaterThan( after.desc );
	expect( after.descLH ).toBeCloseTo( 48, 0 );

	const badgeStyles = await root.evaluate( ( el ) => {
		const active = window.getComputedStyle(
			el.querySelector( '.is-active .meh-stepper__number' )
		);
		const upcoming = window.getComputedStyle(
			el.querySelector( '.is-upcoming .meh-stepper__number' )
		);
		const bg = window.getComputedStyle( el ).backgroundColor;
		const text = Array.from(
			el.querySelectorAll(
				'.meh-stepper__label,.meh-stepper__intro,.is-active .meh-stepper__description'
			),
			( item ) => window.getComputedStyle( item ).color
		);
		return {
			bg,
			text,
			activeBg: active.backgroundColor,
			activeColor: active.color,
			upcomingBg: upcoming.backgroundColor,
		};
	} );

	expect( badgeStyles.upcomingBg ).toBe( 'rgba(0, 0, 0, 0)' );
	expect( badgeStyles.activeBg ).not.toBe( badgeStyles.upcomingBg );
	for ( const color of badgeStyles.text ) {
		expect( contrast( color, badgeStyles.bg ) ).toBeGreaterThanOrEqual(
			4.5
		);
	}
} );

test( 'background-only and text-only block support overrides preserve variation contrast', async ( {
	page,
} ) => {
	await page.goto(
		process.env.STEPPER_DEMO_PATH || '/journey-stepper-demo/'
	);

	const cases = [
		{
			index: 0, // Dark variation
			className: 'has-background',
			styleProp: 'backgroundColor',
			value: '#111111',
			expectedColor: 'rgb(248, 250, 252)',
		},
		{
			index: 1, // Light variation
			className: 'has-background',
			styleProp: 'backgroundColor',
			value: '#fef3c7',
			expectedColor: 'rgb(15, 23, 42)',
		},
		{
			index: 0, // Dark variation
			className: 'has-text-color',
			styleProp: 'color',
			value: '#fde68a',
			expectedColor: 'rgb(253, 230, 138)',
		},
		{
			index: 1, // Light variation
			className: 'has-text-color',
			styleProp: 'color',
			value: '#312e81',
			expectedColor: 'rgb(49, 46, 129)',
		},
	];

	for ( const scenario of cases ) {
		const root = page
			.locator( '.wp-block-meh-journey-stepper' )
			.nth( scenario.index );
		await root.locator( '.meh-stepper__trigger' ).nth( 1 ).press( 'Enter' );

		const result = await root.evaluate(
			( el, { className, styleProp, value } ) => {
				el.classList.remove( 'has-background', 'has-text-color' );
				el.style.backgroundColor = '';
				el.style.color = '';
				el.classList.add( className );
				el.style[ styleProp ] = value;

				const rootStyle = window.getComputedStyle( el );
				return {
					bg: rootStyle.backgroundColor,
					color: rootStyle.color,
					text: Array.from(
						el.querySelectorAll(
							'.meh-stepper__heading,.meh-stepper__intro,.meh-stepper__label,.is-active .meh-stepper__description,.meh-stepper__number'
						),
						( item ) => window.getComputedStyle( item ).color
					),
				};
			},
			scenario
		);

		expect( result.color ).toBe( scenario.expectedColor );
		for ( const color of result.text ) {
			expect( contrast( color, result.bg ) ).toBeGreaterThanOrEqual(
				4.5
			);
		}
	}
} );
