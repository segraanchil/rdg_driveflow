/** The release number (MAJOR.MINOR.PATCH), from package.json at build time. Shown in the site footer and the Admin menu. */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
