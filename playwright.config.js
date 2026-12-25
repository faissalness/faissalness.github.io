module.exports = {
  testDir: './tests',
  testMatch: 'browser_emulator.spec.js',
  timeout: 60_000,
  use: {
    headless: true,
    ...(process.env.CHROMIUM_PATH ? {launchOptions:{executablePath:process.env.CHROMIUM_PATH}} : {}),
    viewport: { width: 390, height: 844 }
  }
};
