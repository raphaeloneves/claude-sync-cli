import { GitLabProviderConfig } from '../config/types';
import { SyncFile, SyncProvider } from './SyncProvider';

type GitLabTreeItem = {
  path: string;
  type: 'blob' | 'tree';
};

type GitLabCommitAction = {
  action: 'create' | 'update';
  file_path: string;
  content: string;
  encoding: 'base64';
};

export class GitLabProvider implements SyncProvider {
  private readonly apiBase: string;
  private readonly projectId: string;
  private readonly branch: string;
  private readonly token: string;

  constructor(config: GitLabProviderConfig, token: string) {
    this.apiBase = `${config.host.replace(/\/$/, '')}/api/v4`;
    this.projectId = encodeURIComponent(config.project);
    this.branch = config.branch;
    this.token = token;
  }

  async push(files: SyncFile[]): Promise<void> {
    const existingPaths = new Set(
      (await this.fetchTree()).map((item) => item.path)
    );

    const actions: GitLabCommitAction[] = files.map((file) => ({
      action: existingPaths.has(file.path) ? 'update' : 'create',
      file_path: file.path,
      content: Buffer.from(file.content).toString('base64'),
      encoding: 'base64',
    }));

    await this.createCommit(actions);
  }

  async pull(): Promise<SyncFile[]> {
    const tree = await this.fetchTree();
    const blobs = tree.filter((item) => item.type === 'blob');

    return Promise.all(
      blobs.map(async (item) => ({
        path: item.path,
        content: await this.fetchFileContent(item.path),
      }))
    );
  }

  private async fetchTree(): Promise<GitLabTreeItem[]> {
    const items: GitLabTreeItem[] = [];
    let page = 1;

    while (true) {
      const response = await this.request<GitLabTreeItem[]>(
        `/projects/${this.projectId}/repository/tree?ref=${this.branch}&recursive=true&per_page=100&page=${page}`
      );

      if (!response) break;
      items.push(...response);
      if (response.length < 100) break;
      page++;
    }

    return items;
  }

  private async fetchFileContent(filePath: string): Promise<string> {
    const encodedPath = encodeURIComponent(filePath);
    const data = await this.request<{ content: string }>(
      `/projects/${this.projectId}/repository/files/${encodedPath}?ref=${this.branch}`
    );
    return Buffer.from(data.content, 'base64').toString('utf-8');
  }

  private async createCommit(actions: GitLabCommitAction[]): Promise<void> {
    if (actions.length === 0) return;

    await this.request(`/projects/${this.projectId}/repository/commits`, {
      method: 'POST',
      body: JSON.stringify({
        branch: this.branch,
        commit_message: `sync: ${new Date().toISOString()}`,
        actions,
      }),
    });
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${this.apiBase}${path}`, {
      ...options,
      headers: {
        'PRIVATE-TOKEN': this.token,
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`GitLab API error ${response.status}: ${body}`);
    }

    return response.json() as Promise<T>;
  }
}
