import { ConfigManager } from '../../config/ConfigManager';
import { ProviderFactory } from '../../providers/ProviderFactory';
import { FileCollector } from '../../sync/FileCollector';
import { SyncEngine } from '../../sync/SyncEngine';
import { ui } from '../../ui/UI';

export async function pushCommand(): Promise<void> {
  try {
    const config = await ConfigManager.load();
    const provider = await ProviderFactory.create(config.provider);
    const engine = new SyncEngine(provider, new FileCollector());

    await engine.push();
  } catch (error) {
    ui.error((error as Error).message);
    process.exit(1);
  }
}
