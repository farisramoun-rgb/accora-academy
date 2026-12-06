type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = LOG_LEVELS[process.env.NODE_ENV === "production" ? "warn" : "debug"];

function formatMessage(level: LogLevel, message: string, data?: Record<string, unknown>) {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
  if (data) {
    return `${prefix} ${message} ${JSON.stringify(data)}`;
  }
  return `${prefix} ${message}`;
}

export const logger = {
  debug(message: string, data?: Record<string, unknown>) {
    if (currentLevel <= LOG_LEVELS.debug) {
      console.debug(formatMessage("debug", message, data));
    }
  },
  info(message: string, data?: Record<string, unknown>) {
    if (currentLevel <= LOG_LEVELS.info) {
      console.log(formatMessage("info", message, data));
    }
  },
  warn(message: string, data?: Record<string, unknown>) {
    if (currentLevel <= LOG_LEVELS.warn) {
      console.warn(formatMessage("warn", message, data));
    }
  },
  error(message: string, error?: Error | unknown, data?: Record<string, unknown>) {
    if (currentLevel <= LOG_LEVELS.error) {
      const errorData = error instanceof Error
        ? { ...data, error: error.message, stack: error.stack }
        : { ...data, error: String(error) };
      console.error(formatMessage("error", message, errorData));
    }
  },
};
