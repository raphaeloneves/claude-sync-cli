import { ConfigManager } from '../config/ConfigManager';
import { ProviderConfig } from '../config/types';
import { GitHubProvider } from './GitHubProvider';
import { GitLabProvider } from './GitLabProvider';
import { LocalProvider } from './LocalProvider';
import { SyncProvider } from './SyncProvider';

export class ProviderFactory {
  static async create(config: ProviderConfig): Promise<SyncProvider> {
    switch (config.type) {
      case 'github': {
        const token = await ConfigManager.loadToken('githubToken', 'CLAUDE_SYNC_GITHUB_TOKEN');
        if (!token) {
          throw new Error(
            'GitHub token not found. Set CLAUDE_SYNC_GITHUB_TOKEN or run `claude-sync init`.'
          );
        }
        return new GitHubProvider(config, token);
      }

      case 'gitlab': {
        const token = await ConfigManager.loadToken('gitlabToken', 'CLAUDE_SYNC_GITLAB_TOKEN');
        if (!token) {
          throw new Error(
            'GitLab token not found. Set CLAUDE_SYNC_GITLAB_TOKEN or run `claude-sync init`.'
          );
        }
        return new GitLabProvider(config, token);
      }

      case 'local':
        return new LocalProvider(config);
    }
  }
}
