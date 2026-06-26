import prompts from 'prompts';
import { ConfigManager } from '../../config/ConfigManager';
import { ui } from '../../ui/UI';

export async function removeCommand(): Promise<void> {
  const initialized = await ConfigManager.isInitialized();
  if (!initialized) {
    ui.warn('claude-sync is not initialized on this machine. Nothing to remove.');
    return;
  }

  const current = await ConfigManager.load();

  console.log(ui.c.label('\nThis will remove the claude-sync connection from this machine.\n'));
  ui.field('Machine', current.machineName);
  ui.field('Provider', current.provider.type);
  console.log(ui.c.dim('\n  Note: your synced files on the remote will not be deleted.\n'));

  const { confirm } = await prompts({
    type: 'confirm',
    name: 'confirm',
    message: 'Remove connection?',
    initial: false,
  });

  if (!confirm) return;

  await ConfigManager.remove();
  ui.success('Connection removed.\n');
}
