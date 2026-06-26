import { z } from 'zod';

export const GitHubProviderConfigSchema = z.object({
  type: z.literal('github'),
  repo: z.string().describe('GitHub repository in "owner/repo" format'),
  branch: z.string().default('main'),
});

export const GitLabProviderConfigSchema = z.object({
  type: z.literal('gitlab'),
  project: z.string().describe('GitLab project path ("namespace/project") or numeric ID'),
  branch: z.string().default('main'),
  host: z.string().default('https://gitlab.com').describe('GitLab instance URL (for self-hosted)'),
});

export const LocalProviderConfigSchema = z.object({
  type: z.literal('local'),
  path: z.string().describe('Absolute path to a local folder (e.g. ~/Dropbox/claude-sync)'),
});

export const SyncConfigSchema = z.object({
  version: z.literal('1'),
  machineName: z.string().describe('Human-readable name for this machine'),
  provider: z.discriminatedUnion('type', [
    GitHubProviderConfigSchema,
    GitLabProviderConfigSchema,
    LocalProviderConfigSchema,
  ]),
});

export type GitHubProviderConfig = z.infer<typeof GitHubProviderConfigSchema>;
export type GitLabProviderConfig = z.infer<typeof GitLabProviderConfigSchema>;
export type LocalProviderConfig = z.infer<typeof LocalProviderConfigSchema>;
export type ProviderConfig = GitHubProviderConfig | GitLabProviderConfig | LocalProviderConfig;
export type SyncConfig = z.infer<typeof SyncConfigSchema>;
