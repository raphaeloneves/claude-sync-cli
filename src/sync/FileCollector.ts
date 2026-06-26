import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import fg from 'fast-glob';
import { SyncFile } from '../providers/SyncProvider';
import { PathMapper } from './PathMapper';

const HOME_DIR = os.homedir();
const CLAUDE_GLOBAL_DIR = path.join(HOME_DIR, '.claude');
const GLOBAL_SETTINGS_FILE = path.join(CLAUDE_GLOBAL_DIR, 'settings.json');
const GLOBAL_HISTORY_FILE = path.join(CLAUDE_GLOBAL_DIR, 'history.jsonl');
const GLOBAL_CLAUDE_MD_FILE = path.join(HOME_DIR, 'CLAUDE.md');
const CLAUDE_PROJECTS_DIR = path.join(CLAUDE_GLOBAL_DIR, 'projects');

// Maps a portable sync prefix → local ~/.claude/* directory.
// Adding support for a new Claude directory is a one-liner here.
const GLOBAL_SYNC_DIRS: Record<string, string> = {
  'global/commands': path.join(CLAUDE_GLOBAL_DIR, 'commands'),
  'global/skills':   path.join(CLAUDE_GLOBAL_DIR, 'skills'),
  'global/tasks':    path.join(CLAUDE_GLOBAL_DIR, 'tasks'),
  'global/sessions': path.join(CLAUDE_GLOBAL_DIR, 'sessions'),
  'global/plans':    path.join(CLAUDE_GLOBAL_DIR, 'plans'),
};

export class FileCollector {
  constructor(private readonly pathMapper: PathMapper = new PathMapper()) {}

  async collectForPush(): Promise<SyncFile[]> {
    const [
      globalSettings,
      globalHistory,
      globalClaudeMd,
      globalDirs,
      projectMemory,
      projectSessions,
      projectFiles,
    ] = await Promise.all([
      this.collectSingleFile(GLOBAL_SETTINGS_FILE, 'global/settings.json'),
      this.collectSingleFile(GLOBAL_HISTORY_FILE, 'global/history.jsonl'),
      this.collectSingleFile(GLOBAL_CLAUDE_MD_FILE, 'global/CLAUDE.md'),
      this.collectFromGlobalDirs(),
      this.collectProjectMemory(),
      this.collectProjectSessions(),
      this.collectCurrentProjectFiles(),
    ]);

    return [
      ...compact([globalSettings, globalHistory, globalClaudeMd]),
      ...globalDirs,
      ...projectMemory,
      ...projectSessions,
      ...projectFiles,
    ];
  }

  async restoreFromPull(files: SyncFile[]): Promise<void> {
    for (const file of files) {
      await this.restoreFile(file);
    }
  }

  private async collectSingleFile(localPath: string, portablePath: string): Promise<SyncFile | null> {
    const exists = await fs.pathExists(localPath);
    if (!exists) return null;

    return {
      path: portablePath,
      content: await fs.readFile(localPath, 'utf-8'),
    };
  }

  private async collectFromGlobalDirs(): Promise<SyncFile[]> {
    const allFiles = await Promise.all(
      Object.entries(GLOBAL_SYNC_DIRS).map(([portablePrefix, localDir]) =>
        this.collectFilesFromDir(localDir, portablePrefix)
      )
    );
    return allFiles.flat();
  }

  private async collectFilesFromDir(localDir: string, portablePrefix: string): Promise<SyncFile[]> {
    const exists = await fs.pathExists(localDir);
    if (!exists) return [];

    const filePaths = await fg('**/*', {
      cwd: localDir,
      dot: true,
      onlyFiles: true,
      ignore: ['**/*.lock'],
    });

    return Promise.all(
      filePaths.map(async (relativePath) => ({
        path: `${portablePrefix}/${relativePath}`,
        content: await fs.readFile(path.join(localDir, relativePath), 'utf-8'),
      }))
    );
  }

  private async collectProjectMemory(): Promise<SyncFile[]> {
    const exists = await fs.pathExists(CLAUDE_PROJECTS_DIR);
    if (!exists) return [];

    const filePaths = await fg('*/memory/**/*', {
      cwd: CLAUDE_PROJECTS_DIR,
      dot: true,
      onlyFiles: true,
    });

    return Promise.all(filePaths.map((p) => this.toPortableProjectFile(p)));
  }

  private async collectProjectSessions(): Promise<SyncFile[]> {
    const exists = await fs.pathExists(CLAUDE_PROJECTS_DIR);
    if (!exists) return [];

    // Session .jsonl files live directly inside the project key directory
    const filePaths = await fg('*/*.jsonl', {
      cwd: CLAUDE_PROJECTS_DIR,
      dot: true,
      onlyFiles: true,
    });

    return Promise.all(filePaths.map((p) => this.toPortableProjectFile(p)));
  }

  private async toPortableProjectFile(relativePath: string): Promise<SyncFile> {
    const segments = relativePath.split('/');
    const claudeProjectKey = segments[0];
    const pathWithinProject = segments.slice(1).join('/');
    const portableProjectKey = this.pathMapper.toPortable(claudeProjectKey);

    return {
      path: `projects/${portableProjectKey}/${pathWithinProject}`,
      content: await fs.readFile(path.join(CLAUDE_PROJECTS_DIR, relativePath), 'utf-8'),
    };
  }

  private async collectCurrentProjectFiles(): Promise<SyncFile[]> {
    const projectClaudeDir = path.join(process.cwd(), '.claude');
    const projectSettingsFile = path.join(projectClaudeDir, 'settings.json');
    const claudeMdFile = path.join(process.cwd(), 'CLAUDE.md');

    const [settingsExists, claudeMdExists] = await Promise.all([
      fs.pathExists(projectSettingsFile),
      fs.pathExists(claudeMdFile),
    ]);

    const files: SyncFile[] = [];

    if (settingsExists) {
      files.push({
        path: 'project/.claude/settings.json',
        content: await fs.readFile(projectSettingsFile, 'utf-8'),
      });
    }

    if (claudeMdExists) {
      files.push({
        path: 'project/CLAUDE.md',
        content: await fs.readFile(claudeMdFile, 'utf-8'),
      });
    }

    return files;
  }

  private async restoreFile(file: SyncFile): Promise<void> {
    // Single global files
    if (file.path === 'global/settings.json') {
      await fs.ensureDir(CLAUDE_GLOBAL_DIR);
      await fs.writeFile(GLOBAL_SETTINGS_FILE, file.content, 'utf-8');
      return;
    }

    if (file.path === 'global/history.jsonl') {
      await fs.ensureDir(CLAUDE_GLOBAL_DIR);
      await fs.writeFile(GLOBAL_HISTORY_FILE, file.content, 'utf-8');
      return;
    }

    if (file.path === 'global/CLAUDE.md') {
      await fs.writeFile(GLOBAL_CLAUDE_MD_FILE, file.content, 'utf-8');
      return;
    }

    // Global directories (commands, skills, tasks, plans, sessions)
    const matchedGlobalDir = Object.entries(GLOBAL_SYNC_DIRS).find(([portablePrefix]) =>
      file.path.startsWith(`${portablePrefix}/`)
    );
    if (matchedGlobalDir) {
      const [portablePrefix, localDir] = matchedGlobalDir;
      const relativePath = file.path.slice(`${portablePrefix}/`.length);
      const localPath = path.join(localDir, relativePath);
      await fs.ensureDir(path.dirname(localPath));

      const content = portablePrefix === 'global/sessions'
        ? sanitizeSessionFile(file.content)
        : file.content;

      await fs.writeFile(localPath, content, 'utf-8');
      return;
    }

    // Project memory and sessions
    if (file.path.startsWith('projects/')) {
      await this.restoreProjectFile(file);
      return;
    }

    // Current project files
    if (file.path === 'project/CLAUDE.md') {
      await fs.writeFile(path.join(process.cwd(), 'CLAUDE.md'), file.content, 'utf-8');
      return;
    }

    if (file.path === 'project/.claude/settings.json') {
      const settingsPath = path.join(process.cwd(), '.claude', 'settings.json');
      await fs.ensureDir(path.dirname(settingsPath));
      await fs.writeFile(settingsPath, file.content, 'utf-8');
      return;
    }
  }

  private async restoreProjectFile(file: SyncFile): Promise<void> {
    const withoutPrefix = file.path.slice('projects/'.length);
    const segments = withoutPrefix.split('/');
    const portableProjectKey = segments[0];
    const pathWithinProject = segments.slice(1).join('/');

    const localProjectKey = this.pathMapper.toLocal(portableProjectKey);
    const localPath = path.join(CLAUDE_PROJECTS_DIR, localProjectKey, pathWithinProject);

    await fs.ensureDir(path.dirname(localPath));
    await fs.writeFile(localPath, file.content, 'utf-8');
  }
}

// Session files carry a pid and status from the machine that created them.
// On a different machine those values are meaningless and would make Claude Code
// think a session is still active when it isn't.
function sanitizeSessionFile(content: string): string {
  try {
    const session = JSON.parse(content);
    session.pid = 0;
    session.status = 'exited';
    return JSON.stringify(session);
  } catch {
    return content;
  }
}

function compact<T>(items: (T | null)[]): T[] {
  return items.filter((item): item is T => item !== null);
}
