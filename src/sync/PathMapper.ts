import os from 'os';

/**
 * Claude Code stores project data under ~/.claude/projects/<encoded-path>/,
 * where the encoded path is the absolute project path with '/' replaced by '-'.
 *
 * Example on machine A (home: /Users/rneves):
 *   project: /Users/rneves/Development/personal
 *   encoded: -Users-rneves-Development-personal
 *   portable:  Development-personal            ← stored in the sync backend
 *
 * Example on machine B (home: /Users/john):
 *   portable:  Development-personal            ← read from the sync backend
 *   encoded: -Users-john-Development-personal  ← reconstructed locally
 *
 * This only works reliably when the project lives at the same relative path
 * from the home directory on both machines, which is the common case.
 */
export class PathMapper {
  private readonly homePrefix: string;

  constructor(homeDir: string = os.homedir()) {
    this.homePrefix = homeDir.replace(/\//g, '-') + '-';
  }

  toPortable(claudeEncodedProjectKey: string): string {
    if (claudeEncodedProjectKey.startsWith(this.homePrefix)) {
      return claudeEncodedProjectKey.slice(this.homePrefix.length);
    }
    return claudeEncodedProjectKey;
  }

  toLocal(portableProjectKey: string): string {
    return this.homePrefix + portableProjectKey;
  }
}
