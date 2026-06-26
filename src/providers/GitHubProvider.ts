import { Octokit } from '@octokit/rest';
import { GitHubProviderConfig } from '../config/types';
import { SyncFile, SyncProvider } from './SyncProvider';

type GitTreeEntry = {
  path: string;
  mode: '100644';
  type: 'blob';
  content: string;
};

type LatestCommit = {
  sha: string;
  treeSha: string;
};

export class GitHubProvider implements SyncProvider {
  private readonly octokit: Octokit;
  private readonly owner: string;
  private readonly repo: string;
  private readonly branch: string;

  constructor(config: GitHubProviderConfig, token: string) {
    this.octokit = new Octokit({ auth: token });
    [this.owner, this.repo] = config.repo.split('/');
    this.branch = config.branch;
  }

  async push(files: SyncFile[]): Promise<void> {
    const latestCommit = await this.getLatestCommit();
    const treeEntries = this.toGitTreeEntries(files);

    const { data: newTree } = await this.octokit.git.createTree({
      owner: this.owner,
      repo: this.repo,
      tree: treeEntries,
      ...(latestCommit && { base_tree: latestCommit.treeSha }),
    });

    const { data: newCommit } = await this.octokit.git.createCommit({
      owner: this.owner,
      repo: this.repo,
      message: `sync: ${new Date().toISOString()}`,
      tree: newTree.sha,
      ...(latestCommit && { parents: [latestCommit.sha] }),
    });

    await this.updateBranchRef(newCommit.sha, latestCommit === undefined);
  }

  async pull(): Promise<SyncFile[]> {
    const latestCommit = await this.getLatestCommit();
    if (!latestCommit) return [];

    const { data: tree } = await this.octokit.git.getTree({
      owner: this.owner,
      repo: this.repo,
      tree_sha: latestCommit.treeSha,
      recursive: 'true',
    });

    const blobs = tree.tree.filter((entry) => entry.type === 'blob');

    return Promise.all(
      blobs.map(async (entry) => ({
        path: entry.path!,
        content: await this.fetchBlobContent(entry.sha!),
      }))
    );
  }

  private async getLatestCommit(): Promise<LatestCommit | undefined> {
    try {
      const { data } = await this.octokit.repos.getBranch({
        owner: this.owner,
        repo: this.repo,
        branch: this.branch,
      });
      return {
        sha: data.commit.sha,
        treeSha: data.commit.commit.tree.sha,
      };
    } catch {
      return undefined;
    }
  }

  private toGitTreeEntries(files: SyncFile[]): GitTreeEntry[] {
    return files.map((file) => ({
      path: file.path,
      mode: '100644',
      type: 'blob',
      content: file.content,
    }));
  }

  private async fetchBlobContent(sha: string): Promise<string> {
    const { data } = await this.octokit.git.getBlob({
      owner: this.owner,
      repo: this.repo,
      file_sha: sha,
    });
    return Buffer.from(data.content, 'base64').toString('utf-8');
  }

  private async updateBranchRef(commitSha: string, isFirstCommit: boolean): Promise<void> {
    if (isFirstCommit) {
      await this.octokit.git.createRef({
        owner: this.owner,
        repo: this.repo,
        ref: `refs/heads/${this.branch}`,
        sha: commitSha,
      });
    } else {
      await this.octokit.git.updateRef({
        owner: this.owner,
        repo: this.repo,
        ref: `heads/${this.branch}`,
        sha: commitSha,
      });
    }
  }
}
