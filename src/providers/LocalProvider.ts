import fs from 'fs-extra';
import path from 'path';
import fg from 'fast-glob';
import { LocalProviderConfig } from '../config/types';
import { SyncFile, SyncProvider } from './SyncProvider';

export class LocalProvider implements SyncProvider {
  private readonly syncDir: string;

  constructor(config: LocalProviderConfig) {
    this.syncDir = config.path;
  }

  async push(files: SyncFile[]): Promise<void> {
    await fs.ensureDir(this.syncDir);

    for (const file of files) {
      const destination = path.join(this.syncDir, file.path);
      await fs.ensureDir(path.dirname(destination));
      await fs.writeFile(destination, file.content, 'utf-8');
    }
  }

  async pull(): Promise<SyncFile[]> {
    const exists = await fs.pathExists(this.syncDir);
    if (!exists) return [];

    const filePaths = await fg('**/*', {
      cwd: this.syncDir,
      dot: true,
      onlyFiles: true,
    });

    return Promise.all(
      filePaths.map(async (relativePath) => ({
        path: relativePath,
        content: await fs.readFile(path.join(this.syncDir, relativePath), 'utf-8'),
      }))
    );
  }
}
