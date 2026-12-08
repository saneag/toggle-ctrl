import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  base: { service: "api", commit: process.env.GIT_COMMIT || "unknown" },
  timestamp: pino.stdTimeFunctions.isoTime,
});
