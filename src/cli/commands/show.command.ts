import fs from 'fs-extra';
import { ConfigManager } from '../../config/ConfigManager';
import { ui } from '../../ui/UI';

export async function showCommand(): Promise<void> {
  const initialized = await ConfigManager.isInitialized();
  if (!initialized) {
    ui.warn('claude-sync is not initialized on this machine. Run `claude-sync init` first.');
    return;
  }

  const config = await ConfigManager.load();

  console.log(ui.c.label('\nCurrent configuration:\n'));
  ui.field('Machine', config.machineName);
  ui.field('Provider', config.provider.type);

  if (config.provider.type === 'github') {
    ui.field('Repo', config.provider.repo);
    ui.field('Branch', config.provider.branch);
    const hasToken = !!(await ConfigManager.loadToken('githubToken', 'CLAUDE_SYNC_GITHUB_TOKEN'));
    ui.field('Token', hasToken ? 'set' : 'not set');
  } else if (config.provider.type === 'gitlab') {
    ui.field('Host', config.provider.host);
    ui.field('Project', config.provider.project);
    ui.field('Branch', config.provider.branch);
    const hasToken = !!(await ConfigManager.loadToken('gitlabToken', 'CLAUDE_SYNC_GITLAB_TOKEN'));
    ui.field('Token', hasToken ? 'set' : 'not set');
  } else if (config.provider.type === 'local') {
    ui.field('Path', config.provider.path);
    const exists = await fs.pathExists(config.provider.path);
    ui.field('Exists', exists ? 'yes' : 'no');
  }

  console.log();
}
