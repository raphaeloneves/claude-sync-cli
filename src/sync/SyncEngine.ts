import { SyncProvider } from '../providers/SyncProvider';
import { FileCollector } from './FileCollector';
import { ui } from '../ui/UI';

export class SyncEngine {
  constructor(
    private readonly provider: SyncProvider,
    private readonly fileCollector: FileCollector = new FileCollector()
  ) {}

  async push(): Promise<void> {
    const spinner = ui.spinner('Collecting Claude files...').start();

    try {
      const files = await this.fileCollector.collectForPush();

      if (files.length === 0) {
        spinner.warn('No Claude files found to sync. Is ~/.claude set up on this machine?');
        return;
      }

      spinner.text = `Pushing ${files.length} files...`;
      await this.provider.push(files);
      spinner.succeed(`Pushed ${files.length} file(s) successfully.`);
    } catch (error) {
      spinner.fail('Push failed.');
      throw error;
    }
  }

  async pull(): Promise<void> {
    const spinner = ui.spinner('Fetching files from remote...').start();

    try {
      const files = await this.provider.pull();

      if (files.length === 0) {
        spinner.warn('No files found on remote. Push from another machine first.');
        return;
      }

      spinner.text = `Restoring ${files.length} file(s)...`;
      await this.fileCollector.restoreFromPull(files);
      spinner.succeed(`Pulled and restored ${files.length} file(s) successfully.`);
    } catch (error) {
      spinner.fail('Pull failed.');
      throw error;
    }
  }
}
