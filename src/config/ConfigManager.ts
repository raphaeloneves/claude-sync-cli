import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { SyncConfig, SyncConfigSchema } from './types';

const CONFIG_DIR = path.join(os.homedir(), '.claude-sync');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const SECRETS_FILE = path.join(CONFIG_DIR, 'secrets.json');

export class ConfigManager {
  static async load(): Promise<SyncConfig> {
    const exists = await fs.pathExists(CONFIG_FILE);
    if (!exists) {
      throw new Error(
        'claude-sync is not initialized on this machine. Run `claude-sync init` first.'
      );
    }

    const raw = await fs.readJson(CONFIG_FILE);
    return SyncConfigSchema.parse(raw);
  }

  static async save(config: SyncConfig): Promise<void> {
    await fs.ensureDir(CONFIG_DIR);
    await fs.writeJson(CONFIG_FILE, config, { spaces: 2 });
  }

  static async isInitialized(): Promise<boolean> {
    return fs.pathExists(CONFIG_FILE);
  }

  static async loadToken(secretKey: string, envVar: string): Promise<string | undefined> {
    if (process.env[envVar]) {
      return process.env[envVar];
    }

    const secretsExist = await fs.pathExists(SECRETS_FILE);
    if (secretsExist) {
      const secrets = await fs.readJson(SECRETS_FILE);
      return secrets[secretKey] as string | undefined;
    }

    return undefined;
  }

  static async saveToken(secretKey: string, token: string): Promise<void> {
    await fs.ensureDir(CONFIG_DIR);
    const existing = (await fs.pathExists(SECRETS_FILE))
      ? await fs.readJson(SECRETS_FILE)
      : {};
    await fs.writeJson(SECRETS_FILE, { ...existing, [secretKey]: token }, { spaces: 2 });
    await fs.chmod(SECRETS_FILE, 0o600);
  }

  static async remove(): Promise<void> {
    await fs.remove(CONFIG_FILE);
    await fs.remove(SECRETS_FILE);
  }
}
