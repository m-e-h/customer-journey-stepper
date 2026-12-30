import { registerBlockType } from '@wordpress/blocks';

import metadata from './block.json';
import Edit from './edit';
import save from './save';

registerBlockType( metadata.name, {
	// Gutenberg strips RichText markup and falls back to the block title.
	__experimentalLabel( attributes, { context } ) {
		if ( context === 'list-view' || context === 'accessibility' ) {
			return attributes.metadata?.name || attributes.label?.trim();
		}
	},
	edit: Edit,
	save,
} );
