import { z } from 'zod';

export const GitHubProviderConfigSchema = z.object({
  type: z.literal('github'),
  repo: z.string().describe('GitHub repository in "owner/repo" format'),
  branch: z.string().default('main'),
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
    LocalProviderConfigSchema,
  ]),
});

export type GitHubProviderConfig = z.infer<typeof GitHubProviderConfigSchema>;
export type LocalProviderConfig = z.infer<typeof LocalProviderConfigSchema>;
export type ProviderConfig = GitHubProviderConfig | LocalProviderConfig;
export type SyncConfig = z.infer<typeof SyncConfigSchema>;
