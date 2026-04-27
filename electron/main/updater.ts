import type { MainLogger } from './logs';

export const registerUpdaterStub = (logger: MainLogger): void => {
  logger.info('updater.stub', 'Auto-update is intentionally stubbed for the MVP.');
};
