const { test, expect } = require( '@playwright/test' );

// Use a separate local editor session. No credentials belong in the repository.
test.use( { storageState: process.env.WP_STORAGE_STATE } );
test.skip(
	! process.env.WP_STORAGE_STATE,
	'Set WP_STORAGE_STATE for editor tests.'
);

async function insertStepper( page ) {
	await page.goto( '/wp-admin/post-new.php' );
	await page.waitForFunction(
		() =>
			window.wp?.data?.select( 'core/editor' )?.getCurrentPostId() &&
			window.wp.blocks?.getBlockType( 'meh/journey-stepper' )
	);
	await page.evaluate( () => {
		const { blocks, data } = window.wp;
		const item = data
			.select( 'core/block-editor' )
			.getInserterItems()
			.find( ( entry ) => entry.name === 'meh/journey-stepper' );
		data.dispatch( 'core/block-editor' ).insertBlock(
			blocks.createBlock(
				item.name,
				item.initialAttributes,
				blocks.createBlocksFromInnerBlocksTemplate( item.innerBlocks )
			)
		);
	} );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const root = canvas.locator( '.meh-stepper-editor' );
	await expect( root.locator( '.meh-stepper__stage' ) ).toHaveCount( 4 );
	await expect( root ).toHaveClass( /alignfull/ );
	await page.keyboard.press( 'Escape' );
	await page.keyboard.press( 'Escape' );
	return root;
}

test( 'editors can reorder, add, duplicate and remove within bounds', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const stages = root.locator( '.meh-stepper__stage' );
	const toggle = page.getByRole( 'button', { name: 'Stages', exact: true } );
	const menu = page.getByRole( 'menu', { name: 'Stages' } );
	const add = menu.getByRole( 'menuitem', { name: 'Add stage' } );
	const duplicate = menu.getByRole( 'menuitem', {
		name: /^Duplicate stage/,
	} );
	const remove = menu.getByRole( 'menuitem', { name: /^Remove stage/ } );

	// The parent and individual stages share one keyboard-accessible toolbar menu.
	await root.locator( '.meh-stepper__heading' ).click();
	await toggle.press( 'ArrowDown' );
	await expect( menu ).toContainText( '4 of 6 stages' );
	await expect( add ).toBeFocused();
	await page.keyboard.press( 'Enter' );
	await expect( stages ).toHaveCount( 5 );
	await expect( stages.last() ).toContainText(
		'Stage 05 needs label, description, image'
	);
	await root.getByRole( 'button', { name: 'Preview stage 02' } ).click();
	await toggle.click();
	await expect( duplicate ).toHaveText( 'Duplicate stage 02' );
	await duplicate.click();
	await expect( stages ).toHaveCount( 6 );
	await expect(
		root.getByRole( 'button', { name: /^Add stage/ } )
	).toHaveCount( 0 );
	await toggle.click();
	await expect( add ).toBeDisabled();
	await expect( duplicate ).toBeDisabled();
	await page.keyboard.press( 'Escape' );
	await expect( stages.nth( 2 ) ).toContainText( 'Evaluate in real time' );

	// Verify the canvas Add stage button works once count is below max.
	await toggle.click();
	await remove.click();
	await expect( stages ).toHaveCount( 5 );
	const canvasAdd = root.getByRole( 'button', {
		name: 'Add stage (5 of 6)',
	} );
	await expect( canvasAdd ).toBeVisible();
	await canvasAdd.click();
	await expect( stages ).toHaveCount( 6 );
	await toggle.click();
	await remove.click();
	await expect( stages ).toHaveCount( 5 );
	await toggle.click();
	await add.click();
	await expect( stages ).toHaveCount( 6 );

	// Inner stages stay unlocked so List View drag-and-drop reordering works without lock icons.
	const permissions = await page.evaluate( () => {
		const { data } = window.wp;
		const sel = data.select( 'core/block-editor' );
		const parent = sel
			.getBlocks()
			.find( ( block ) => block.name === 'meh/journey-stepper' );
		const first = parent.innerBlocks[ 0 ].clientId;
		data.dispatch( 'core/block-editor' ).moveBlocksDown(
			[ first ],
			parent.clientId
		);
		return {
			templateLock: sel.getTemplateLock( parent.clientId ),
			canInsert: sel.canInsertBlocks( [ first ], parent.clientId ),
			canMove: sel.canMoveBlocks( [ first ], parent.clientId ),
		};
	} );
	expect( permissions ).toEqual( {
		templateLock: false,
		canInsert: true,
		canMove: true,
	} );
	await expect( stages ).toHaveCount( 6 );
	await expect( stages.nth( 1 ) ).toContainText(
		'Capture and enrich signals'
	);
	for ( let i = 5; i >= 3; i-- ) {
		await toggle.click();
		await remove.click();
		await expect( stages ).toHaveCount( i );
	}
	await toggle.click();
	await expect( remove ).toBeDisabled();
} );

function isSavingLocked( page ) {
	return page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).isPostSavingLocked()
	);
}

test( 'a native duplicate can be removed without dropping the last stage', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const labels = root.locator( '.meh-stepper__label' );
	const notice = root.locator( '.meh-stepper-editor__notice' );
	const original = [ 'A', 'B', 'C', 'D', 'E', 'F' ];
	await page.evaluate( ( names ) => {
		const { blocks, data } = window.wp;
		data.dispatch( 'core/editor' ).editPost( { status: 'private' } );
		const editor = data.select( 'core/block-editor' );
		const actions = data.dispatch( 'core/block-editor' );
		const [ parent ] = editor.getBlocksByName( 'meh/journey-stepper' );
		actions.replaceInnerBlocks(
			parent,
			names.map( ( label ) =>
				blocks.createBlock( 'meh/journey-stage', { label } )
			)
		);
		actions.duplicateBlocks( [ editor.getBlockOrder( parent )[ 0 ] ] );
	}, original );
	await expect( labels ).toHaveText( [ 'A', ...original ] );
	await expect.poll( () => isSavingLocked( page ) ).toBe( true );
	await expect( notice ).toContainText( 'Remove 1 stage' );
	await expect( notice ).toContainText( 'Select the stage' );
	await expect(
		notice.getByRole( 'button', { name: /Remove/ } )
	).toHaveCount( 0 );

	await root.getByRole( 'button', { name: 'Preview stage 02' } ).click();
	await page.getByRole( 'button', { name: 'Stages', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: 'Remove stage 02' } ).click();
	await expect( labels ).toHaveText( original );
	await expect( notice ).toHaveCount( 0 );
	await expect.poll( () => isSavingLocked( page ) ).toBe( false );
} );

test( 'live updates stay locked across editor modes and unlock on repair or deletion', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const isLocked = () => isSavingLocked( page );
	const setMode = ( mode ) =>
		page.evaluate(
			( next ) =>
				window.wp.data
					.dispatch( 'core/editor' )
					.switchEditorMode( next ),
			mode
		);
	// Exercise a live status in memory without publishing the fixture.
	await page.evaluate( () => {
		const { data } = window.wp;
		data.dispatch( 'core/editor' ).editPost( { status: 'private' } );
		const editor = data.select( 'core/block-editor' );
		const [ parent ] = editor.getBlocksByName( 'meh/journey-stepper' );
		data.dispatch( 'core/block-editor' ).removeBlocks(
			editor.getBlockOrder( parent ).slice( 2 )
		);
	} );
	const notice = root.locator( '.meh-stepper-editor__notice' );
	await expect( notice ).toContainText( 'Add 1 more stage' );
	await expect.poll( isLocked ).toBe( true );

	await setMode( 'text' );
	const source = page.locator( 'textarea.editor-post-text-editor' );
	await expect( source ).toBeVisible();
	await expect.poll( isLocked ).toBe( true );
	const invalid = await source.inputValue();
	// Use Gutenberg serialization for the extra stage, as a Code editor paste would.
	const stage = await page.evaluate( () => {
		const { createBlock, serialize } = window.wp.blocks;
		return serialize( [ createBlock( 'meh/journey-stage' ) ] );
	} );
	const end = invalid.lastIndexOf( '<!-- /wp:meh/journey-stepper' );
	expect( end ).toBeGreaterThan( 0 );
	await source.fill( invalid.slice( 0, end ) + stage + invalid.slice( end ) );
	await expect.poll( isLocked ).toBe( false );
	await source.fill( invalid );
	await expect.poll( isLocked ).toBe( true );

	await setMode( 'visual' );
	await notice.getByRole( 'button', { name: 'Add stage' } ).click();
	await expect( root.locator( '.meh-stepper__stage' ) ).toHaveCount( 3 );
	await expect.poll( isLocked ).toBe( false );

	// Every stepper must be valid, including one nested in another container.
	await page.evaluate( () => {
		const { blocks, data } = window.wp;
		const editor = data.select( 'core/block-editor' );
		const [ parent ] = editor.getBlocksByName( 'meh/journey-stepper' );
		const stepper = editor.getBlock( parent );
		const invalidCopy = blocks.cloneBlock(
			stepper,
			{},
			stepper.innerBlocks
				.slice( 0, 2 )
				.map( ( child ) => blocks.cloneBlock( child ) )
		);
		const group = blocks.createBlock( 'core/group', {}, [ invalidCopy ] );
		data.dispatch( 'core/block-editor' ).insertBlock( group, 1, '' );
	} );
	await expect.poll( isLocked ).toBe( true );
	await page.evaluate( () => {
		const { data } = window.wp;
		const editor = data.select( 'core/block-editor' );
		const [ , second ] = editor.getBlocksByName( 'meh/journey-stepper' );
		data.dispatch( 'core/block-editor' ).removeBlock( second );
	} );
	await expect.poll( isLocked ).toBe( false );
} );

test( 'an invalid draft saves but cannot go live through a status-only REST update', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const draftId = await page.evaluate( () => {
		const editor = window.wp.data.select( 'core/editor' );
		return (
			editor.getCurrentPostType() === 'post' &&
			editor.getCurrentPostAttribute( 'status' ) === 'auto-draft' &&
			editor.getCurrentPostId()
		);
	} );
	expect( draftId ).toBeGreaterThan( 0 );
	try {
		await page.evaluate( () => {
			const { data } = window.wp;
			const editor = data.select( 'core/block-editor' );
			const [ parent ] = editor.getBlocksByName( 'meh/journey-stepper' );
			data.dispatch( 'core/block-editor' ).removeBlocks(
				editor.getBlockOrder( parent ).slice( 2 )
			);
			data.dispatch( 'core/editor' ).editPost( {
				title: 'Temporary stage validation test',
				status: 'draft',
			} );
		} );
		await expect(
			root.locator( '.meh-stepper-editor__notice' )
		).toBeVisible();
		// Opening the confirmation panel must not leave a draft locked on cancel.
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).openPublishSidebar()
		);
		await expect(
			page.locator(
				'.editor-post-publish-panel__header-publish-button button'
			)
		).toBeDisabled();
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).closePublishSidebar()
		);
		await expect.poll( () => isSavingLocked( page ) ).toBe( false );
		const result = await page.evaluate( async ( id ) => {
			const { data, apiFetch, blocks } = window.wp;
			const editor = data.select( 'core/editor' );
			const path = '/wp/v2/posts/' + id;
			const locked = editor.isPostSavingLocked();
			await data.dispatch( 'core/editor' ).savePost();
			const saved = await apiFetch( { path: path + '?context=edit' } );
			const [ parent ] = blocks.parse( saved.content.raw );
			const errors = [];
			for ( const changes of [
				{ status: 'private' },
				{
					status: 'private',
					content: blocks.serialize( [
						blocks.createBlock( 'core/group', {}, [
							blocks.cloneBlock(
								parent,
								{},
								Array.from( { length: 7 }, () =>
									blocks.createBlock( 'meh/journey-stage' )
								)
							),
						] ),
					] ),
				},
			] ) {
				try {
					await apiFetch( { path, method: 'POST', data: changes } );
				} catch ( error ) {
					errors.push( error.code );
				}
			}
			const after = await apiFetch( { path: path + '?context=edit' } );
			return {
				locked,
				count: parent.innerBlocks.length,
				status: after.status,
				errors,
			};
		}, draftId );
		expect( result ).toEqual( {
			locked: false,
			count: 2,
			status: 'draft',
			errors: [
				'meh_journey_stepper_invalid_count',
				'meh_journey_stepper_invalid_count',
			],
		} );
	} finally {
		await page.evaluate(
			( id ) =>
				window.wp.apiFetch( {
					path: '/wp/v2/posts/' + id + '?force=true',
					method: 'DELETE',
				} ),
			draftId
		);
	}
} );

test( 'locked patterns keep ownership of structure and playback', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	await page.evaluate( () => {
		const { blocks, data } = window.wp;
		const parent = data
			.select( 'core/block-editor' )
			.getBlocks()
			.find( ( block ) => block.name === 'meh/journey-stepper' );
		const group = blocks.createBlock(
			'core/group',
			{ templateLock: 'contentOnly' },
			[ blocks.cloneBlock( parent ) ]
		);
		data.dispatch( 'core/block-editor' ).replaceBlocks(
			[ parent.clientId ],
			[ group ]
		);
	} );
	await expect( root.locator( '.meh-stepper__stage' ) ).toHaveCount( 4 );
	await root.locator( '.meh-stepper__label' ).first().click();
	await expect(
		page.getByRole( 'button', { name: 'Stages', exact: true } )
	).toHaveCount( 0 );
	await expect(
		root.getByRole( 'button', { name: /^Add stage/ } )
	).toHaveCount( 0 );
	await expect(
		root.getByRole( 'button', { name: 'Media Library' } )
	).toBeEnabled();
	await expect(
		root.locator( '.meh-stepper__label' ).first()
	).toBeEditable();

	// Selecting a stage image inside a contentOnly Group keeps alt text and
	// decorative controls accessible right from the block toolbar.
	await root.getByRole( 'button', { name: 'Media Library' } ).click();
	await chooseImage( page );
	const preview = root.locator( '.meh-stepper__media img' );
	await expect( preview ).toBeVisible();
	const altButton = page.getByRole( 'button', {
		name: 'Alt text',
		exact: true,
	} );
	await expect( altButton ).toBeVisible();
	await altButton.click();
	const alt = page.getByRole( 'textbox', {
		name: 'Alternative text override',
	} );
	await expect( alt ).toBeVisible();
	await alt.fill( 'Locked group alt' );
	await expect( preview ).toHaveAttribute( 'alt', 'Locked group alt' );
	const decorative = page.getByLabel( 'Mark image as decorative' );
	await expect( decorative ).toBeVisible();
	await decorative.check();
	await expect( preview ).toHaveAttribute( 'alt', '' );
	await page.keyboard.press( 'Escape' );
	await expect( alt ).toHaveCount( 0 );
} );

test( 'a narrow editor keeps the image beside the selected copy', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	await root.evaluate( ( element ) => {
		element.style.setProperty( 'max-width', '500px', 'important' );
	} );
	await root
		.getByRole( 'button', { name: 'Preview stage 02' } )
		.press( 'Enter' );
	const media = root.locator( '.meh-stepper-editor__media-column' );
	await expect( media ).toContainText( 'Stage 02 image' );
	await expect(
		media.getByRole( 'button', { name: 'Upload' } )
	).toBeVisible();
	await expect(
		media.getByRole( 'button', { name: 'Media Library' } )
	).toBeVisible();
	const position = ( item ) =>
		item.evaluate( ( el ) => el.getBoundingClientRect().top );
	expect( await position( media ) ).toBeGreaterThan(
		await position( root.locator( '.meh-stepper__description' ) )
	);
	expect( await position( media ) ).toBeLessThan(
		await position( root.locator( '.meh-stepper__stage' ).nth( 2 ) )
	);
} );

async function chooseImage( page, index = 0 ) {
	const library = page.locator( '.media-modal:visible' );
	await library.getByRole( 'tab', { name: 'Media Library' } ).click();
	const image = library.locator( '.attachment' ).nth( index );
	await image.click();
	const id = Number( await image.getAttribute( 'data-id' ) );
	expect( id ).toBeGreaterThan( 0 );
	await library
		.getByRole( 'button', { name: 'Select', exact: true } )
		.click();
	return id;
}

test( 'the media picker, toolbar and image settings follow the selected stage', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const picker = root.getByRole( 'button', { name: 'Media Library' } );
	const preview = root.locator( '.meh-stepper__media img' );
	const replace = page.getByRole( 'button', {
		name: /^Replace( image)?$/,
	} );
	const alt = page.getByRole( 'textbox', {
		name: 'Alternative text override',
	} );

	await root.getByRole( 'button', { name: 'Preview stage 02' } ).click();
	await picker.press( 'Enter' );
	const firstId = await chooseImage( page );
	await expect( preview ).toBeVisible();
	const firstUrl = await preview.getAttribute( 'src' );
	await expect( replace ).toBeVisible();
	// Gutenberg remembers the sidebar state between editing sessions.
	const settings = page.getByRole( 'button', {
		name: 'Settings',
		exact: true,
	} );
	if ( ( await settings.getAttribute( 'aria-pressed' ) ) === 'false' ) {
		await settings.click();
	}
	const panel = page.getByRole( 'button', {
		name: 'Stage image',
		exact: true,
	} );
	if ( ( await panel.getAttribute( 'aria-expanded' ) ) === 'false' ) {
		await panel.click();
	}
	await alt.fill( 'Workspace readiness' );
	await expect( preview ).toHaveAttribute( 'alt', 'Workspace readiness' );
	await page.getByLabel( 'Mark image as decorative' ).check();
	await expect( preview ).toHaveAttribute( 'alt', '' );

	// The toolbar for stage 03 must leave the preceding marker clickable.
	await root.getByRole( 'button', { name: 'Preview stage 03' } ).click();
	await expect(
		page.getByRole( 'button', { name: 'Add image', exact: true } )
	).toBeVisible();
	await expect( picker ).toBeVisible();
	await expect( preview ).toHaveCount( 0 );
	await root.getByRole( 'button', { name: 'Preview stage 02' } ).click();
	await expect( preview ).toHaveAttribute( 'src', firstUrl );

	await root.locator( '.meh-stepper__heading' ).click();
	await root
		.getByRole( 'button', { name: 'Edit stage 02 image' } )
		.press( 'Enter' );
	await replace.press( 'ArrowDown' );
	await page.getByRole( 'menuitem', { name: 'Open Media Library' } ).click();
	const secondId = await chooseImage( page, 1 );
	expect( secondId ).not.toBe( firstId );
	await expect( preview ).toBeVisible();
	await expect( preview ).not.toHaveAttribute( 'src', firstUrl );
	await expect( alt ).toHaveValue( '' );

	await replace.click();
	await page.getByRole( 'menuitem', { name: 'Reset' } ).click();
	await expect( picker ).toBeVisible();
	await expect( preview ).toHaveCount( 0 );
	await expect( alt ).toHaveCount( 0 );
} );

test( 'an edited stage keeps its image and position after saving and reopening', async ( {
	page,
} ) => {
	const root = await insertStepper( page );
	const draftId = await page.evaluate( () => {
		const editor = window.wp.data.select( 'core/editor' );
		return (
			editor.getCurrentPostType() === 'post' &&
			editor.getCurrentPostAttribute( 'status' ) === 'auto-draft' &&
			editor.getCurrentPostId()
		);
	} );
	expect( draftId ).toBeGreaterThan( 0 );
	try {
		const heading = root.locator( '.meh-stepper__heading' );
		const labels = root.locator( '.meh-stepper__label' );
		const description = root.locator( '.meh-stepper__description p' );
		await heading.fill( 'First steps' );
		await labels.first().fill( 'Connect your account' );
		await description.fill( 'Select a workspace to begin.' );
		await root.getByRole( 'button', { name: 'Media Library' } ).click();
		const mediaId = await chooseImage( page );
		const preview = root.locator( '.meh-stepper__media img' );
		await expect( preview ).toBeVisible();
		const src = await preview.getAttribute( 'src' );

		await page.evaluate( async () => {
			const { data } = window.wp;
			const parent = data
				.select( 'core/block-editor' )
				.getBlocks()
				.find( ( block ) => block.name === 'meh/journey-stepper' );
			data.dispatch( 'core/block-editor' ).moveBlocksDown(
				[ parent.innerBlocks[ 0 ].clientId ],
				parent.clientId
			);
			const editor = data.dispatch( 'core/editor' );
			editor.editPost( {
				title: 'Temporary stepper test',
				status: 'draft',
			} );
			await editor.savePost();
		} );
		await page.goto( `/wp-admin/post.php?post=${ draftId }&action=edit` );
		await expect( heading ).toHaveText( 'First steps' );
		await expect( labels.nth( 1 ) ).toHaveText( 'Connect your account' );
		await root
			.getByRole( 'button', { name: 'Preview stage 02' } )
			.press( 'Enter' );
		await expect( description ).toHaveText(
			'Select a workspace to begin.'
		);
		await expect( preview ).toHaveAttribute( 'src', src );
		const saved = await page.evaluate( () => {
			const parent = window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.find( ( block ) => block.name === 'meh/journey-stepper' );
			return {
				valid:
					parent.isValid &&
					parent.innerBlocks.every( ( stage ) => stage.isValid ),
				mediaId: parent.innerBlocks[ 1 ].attributes.mediaId,
			};
		} );
		expect( saved ).toEqual( { valid: true, mediaId } );
	} finally {
		// Only remove the fresh post created by the test, never a fixture page.
		await page.evaluate(
			( id ) =>
				window.wp.apiFetch( {
					path: `/wp/v2/posts/${ id }?force=true`,
					method: 'DELETE',
				} ),
			draftId
		);
	}
} );
