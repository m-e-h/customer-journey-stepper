import { InnerBlocks } from '@wordpress/block-editor';

/**
 * Saves only inner stage blocks so front-end markup is rendered dynamically
 * by `render.php` without causing block deprecation issues.
 *
 * @return {JSX.Element} InnerBlocks content placeholder.
 */
export default function save() {
	return <InnerBlocks.Content />;
}
