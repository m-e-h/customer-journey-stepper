const fs = require( 'fs' );
const { defineConfig } = require( '@playwright/test' );

const systemChromium = '/usr/bin/chromium';
const executablePath =
	process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
	( fs.existsSync( systemChromium ) ? systemChromium : undefined );

module.exports = defineConfig( {
	testDir: './tests/e2e',
	timeout: 30000,
	retries: 0,
	use: {
		baseURL: process.env.WP_BASE_URL || 'http://localhost:8882',
		viewport: { width: 1280, height: 900 },
		launchOptions: executablePath ? { executablePath } : undefined,
	},
} );
