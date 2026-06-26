import { ConfigManager } from '../../config/ConfigManager';
import { promptFullConfig } from './init.command';
import { ui } from '../../ui/UI';

export async function editCommand(): Promise<void> {
  const current = await ConfigManager.load();

  console.log(ui.c.label('\nCurrent configuration:\n'));
  ui.field('Machine', current.machineName);
  ui.field('Provider', current.provider.type);

  if (current.provider.type === 'local') {
    ui.field('Path', current.provider.path);
  } else if (current.provider.type === 'github') {
    ui.field('Repo', current.provider.repo);
    ui.field('Branch', current.provider.branch);
  }

  console.log();

  const updated = await promptFullConfig(current);
  if (!updated) return;

  await ConfigManager.save(updated);
  ui.success('Configuration updated.\n');
}
