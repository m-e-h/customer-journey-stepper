const AdmZip = require( 'adm-zip' );
const plugin = 'customer-journey-stepper';
const archive = new AdmZip( plugin + '.zip' );
for ( const required of [
	'build/blocks-manifest.php',
	'build/journey-stepper/view.js',
	'build/journey-stepper/render.php',
	'patterns/journey-stepper-starter.php',
] ) {
	if ( ! archive.getEntry( plugin + '/' + required ) ) {
		throw new Error( 'Missing plugin file ' + required );
	}
}
const demo = new AdmZip();
demo.addLocalFile( 'blueprint.json' );
demo.addLocalFile( plugin + '.zip' );
demo.addLocalFile( 'scripts/demo.php', 'scripts' );
demo.writeZip( plugin + '-playground.zip' );
