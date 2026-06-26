import os from 'os';
import prompts from 'prompts';
import { ConfigManager } from '../../config/ConfigManager';
import { GitHubProviderConfig, GitLabProviderConfig, LocalProviderConfig, SyncConfig } from '../../config/types';
import { ui } from '../../ui/UI';

export async function initCommand(): Promise<void> {
  ui.banner();

  const alreadyInitialized = await ConfigManager.isInitialized();
  if (alreadyInitialized) {
    const { overwrite } = await prompts({
      type: 'confirm',
      name: 'overwrite',
      message: 'claude-sync is already initialized on this machine. Overwrite config?',
      initial: false,
    });
    if (!overwrite) return;
  }

  const config = await promptFullConfig();
  if (!config) return;

  await ConfigManager.save(config);
  ui.success('Setup complete! Run `claude-sync push` to upload your files.\n');
}

export async function promptFullConfig(current?: SyncConfig): Promise<SyncConfig | null> {
  const { machineName } = await prompts({
    type: 'text',
    name: 'machineName',
    message: 'Give this machine a name (e.g. "work-laptop", "home-desktop"):',
    initial: current?.machineName,
    validate: (value) => value.trim().length > 0 || 'Machine name cannot be empty.',
  });

  if (!machineName) return null;

  const providerChoices = [
    { title: 'GitHub (private repository)', description: 'Free private repos on GitHub.', value: 'github' },
    { title: 'GitLab (private repository)', description: 'Free private repos on GitLab. Supports self-hosted.', value: 'gitlab' },
    { title: 'Local folder', description: 'Point at a Dropbox, iCloud, or OneDrive folder.', value: 'local' },
  ];

  const currentIndex = providerChoices.findIndex((c) => c.value === current?.provider.type);

  const { providerType } = await prompts({
    type: 'select',
    name: 'providerType',
    message: 'Choose where to store your synced files:',
    choices: providerChoices,
    initial: currentIndex >= 0 ? currentIndex : 0,
  });

  if (!providerType) return null;

  const currentGitHub = current?.provider.type === 'github' ? current.provider : undefined;
  const currentGitLab = current?.provider.type === 'gitlab' ? current.provider : undefined;
  const currentLocal  = current?.provider.type === 'local'  ? current.provider : undefined;

  switch (providerType) {
    case 'github': return collectGitHubConfig(machineName, currentGitHub);
    case 'gitlab': return collectGitLabConfig(machineName, currentGitLab);
    case 'local':  return collectLocalConfig(machineName, currentLocal);
  }

  return null;
}

async function collectGitHubConfig(
  machineName: string,
  current?: GitHubProviderConfig
): Promise<SyncConfig | null> {
  const answers = await prompts([
    {
      type: 'text',
      name: 'repo',
      message: 'GitHub repository (e.g. "your-username/claude-sync-data"):',
      initial: current?.repo,
      validate: (value) =>
        /^[\w.-]+\/[\w.-]+$/.test(value) || 'Must be in "owner/repo" format.',
    },
    {
      type: 'text',
      name: 'branch',
      message: 'Branch to use:',
      initial: current?.branch ?? 'main',
    },
    {
      type: 'password',
      name: 'token',
      message: current
        ? 'GitHub personal access token (leave blank to keep existing):'
        : 'GitHub personal access token (needs "repo" scope):',
    },
  ]);

  if (!answers.repo) return null;

  if (answers.token) {
    await ConfigManager.saveToken('githubToken', answers.token);
    ui.info('Token saved to ~/.claude-sync/secrets.json (mode 600)');
  }

  return {
    version: '1',
    machineName,
    provider: { type: 'github', repo: answers.repo, branch: answers.branch ?? 'main' },
  };
}

async function collectGitLabConfig(
  machineName: string,
  current?: GitLabProviderConfig
): Promise<SyncConfig | null> {
  const answers = await prompts([
    {
      type: 'text',
      name: 'host',
      message: 'GitLab instance URL:',
      initial: current?.host ?? 'https://gitlab.com',
      validate: (value) => value.trim().length > 0 || 'Host cannot be empty.',
    },
    {
      type: 'text',
      name: 'project',
      message: 'GitLab project path (e.g. "your-username/claude-sync-data"):',
      initial: current?.project,
      validate: (value) =>
        /^[\w.-]+\/[\w.-]+$/.test(value) || 'Must be in "namespace/project" format.',
    },
    {
      type: 'text',
      name: 'branch',
      message: 'Branch to use:',
      initial: current?.branch ?? 'main',
    },
    {
      type: 'password',
      name: 'token',
      message: current
        ? 'GitLab personal access token (leave blank to keep existing):'
        : 'GitLab personal access token (needs "api" scope):',
    },
  ]);

  if (!answers.project) return null;

  if (answers.token) {
    await ConfigManager.saveToken('gitlabToken', answers.token);
    ui.info('Token saved to ~/.claude-sync/secrets.json (mode 600)');
  }

  return {
    version: '1',
    machineName,
    provider: {
      type: 'gitlab',
      host: answers.host ?? 'https://gitlab.com',
      project: answers.project,
      branch: answers.branch ?? 'main',
    },
  };
}

async function collectLocalConfig(
  machineName: string,
  current?: LocalProviderConfig
): Promise<SyncConfig | null> {
  const { syncPath } = await prompts({
    type: 'text',
    name: 'syncPath',
    message: 'Path to your local sync folder (e.g. "~/Dropbox/claude-sync"):',
    initial: current?.path,
    validate: (value) => value.trim().length > 0 || 'Path cannot be empty.',
  });

  if (!syncPath) return null;

  const resolvedPath = (syncPath as string)
    .replace(/\\(.)/g, '$1')
    .replace(/^~/, process.env.HOME ?? os.homedir());

  return {
    version: '1',
    machineName,
    provider: { type: 'local', path: resolvedPath },
  };
}
