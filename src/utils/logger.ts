export enum LogLevel {
    DEBUG = 'DEBUG',
    INFO = 'INFO',
    WARN = 'WARN',
    ERROR = 'ERROR',
}

export class Logger {
    static log(level: LogLevel, message: string, data?: any) {
        const timestamp = new Date().toISOString();
        const prefix = `[${timestamp}] ${level}:`;

        switch (level) {
            case LogLevel.ERROR:
                console.error(`\x1b[31m${prefix}\x1b[0m`, message, data || '');
                break;
            case LogLevel.WARN:
                console.warn(`\x1b[33m${prefix}\x1b[0m`, message, data || '');
                break;
            case LogLevel.INFO:
                console.log(`\x1b[36m${prefix}\x1b[0m`, message, data || '');
                break;
            case LogLevel.DEBUG:
                console.debug(`\x1b[35m${prefix}\x1b[0m`, message, data || '');
                break;
        }
    }

    static info(message: string, data?: any) {
        this.log(LogLevel.INFO, message, data);
    }

    static error(message: string, data?: any) {
        this.log(LogLevel.ERROR, message, data);
    }

    static warn(message: string, data?: any) {
        this.log(LogLevel.WARN, message, data);
    }

    static debug(message: string, data?: any) {
        this.log(LogLevel.DEBUG, message, data);
    }
}