/**
 * Structured, environment-aware logger utility
 * Replaces all raw console.log/console.error throughout the codebase
 */
const isDev = process.env.NODE_ENV !== 'production';

const logger = {
    /** Operational messages — dev only */
    info: (...args) => isDev && console.log('[INFO]', ...args),

    /** Warning messages — always visible */
    warn: (...args) => console.warn('[WARN]', ...args),

    /** Error conditions — message always, stack in dev only */
    error: (message, error = null) => {
        console.error(`[ERROR] ${message}`);
        if (isDev && error) console.error(error);
    },

    /** Verbose debugging — dev only */
    debug: (...args) => isDev && console.log('[DEBUG]', ...args),

    /** Startup banner — always visible */
    startup: (...args) => console.log('[STARTUP]', ...args),
};

module.exports = logger;
