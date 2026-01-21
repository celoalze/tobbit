type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * LoggerService provides a centralized way to log messages.
 * It currently wraps console methods but is designed to be easily 
 * extended with Sentry or other monitoring tools.
 */
export const LoggerService = {
  log: (level: LogLevel, message: string, data?: any) => {
    if (__DEV__) {
      const timestamp = new Date().toISOString();
      const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
      
      switch (level) {
        case 'debug':
          console.debug(prefix, message, data || '');
          break;
        case 'info':
          console.info(prefix, message, data || '');
          break;
        case 'warn':
          console.warn(prefix, message, data || '');
          break;
        case 'error':
          console.error(prefix, message, data || '');
          break;
      }
    } else {
      // Production Logging Strategy
      // TODO: Integrate Sentry or Crashlytics here
      if (level === 'error' || level === 'warn') {
        // Minimal production logging (or send to remote service)
        console.log(`[${level.toUpperCase()}] ${message}`, data || '');
      }
    }
  },

  debug: (message: string, data?: any) => LoggerService.log('debug', message, data),
  info: (message: string, data?: any) => LoggerService.log('info', message, data),
  warn: (message: string, data?: any) => LoggerService.log('warn', message, data),
  error: (message: string, data?: any) => LoggerService.log('error', message, data),
};
