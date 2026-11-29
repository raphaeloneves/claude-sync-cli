#!/usr/bin/env node

import { Command } from 'commander';
import { ui } from '../ui/UI';
import { initCommand } from './commands/init.command';
import { pushCommand } from './commands/push.command';
import { pullCommand } from './commands/pull.command';
import { editCommand } from './commands/edit.command';
import { removeCommand } from './commands/remove.command';
import { showCommand } from './commands/show.command';

// Resolves to the package root from both src/cli and dist/cli.
const { version } = require('../../package.json');

const program = new Command();

program
  .name('claude-sync')
  .description('Sync Claude Code projects and settings across devices')
  .version(version);

program
  .command('init')
  .description('Set up claude-sync on this machine')
  .action(initCommand);

program
  .command('push')
  .description('Upload local Claude files to your sync provider')
  .action(pushCommand);

program
  .command('pull')
  .description('Download Claude files from your sync provider to this machine')
  .action(pullCommand);

program
  .command('edit')
  .description('Edit the connection settings for this machine')
  .action(editCommand);

program
  .command('remove')
  .description('Remove the claude-sync connection from this machine')
  .action(removeCommand);

program
  .command('show')
  .description('Show the sync provider configured on this machine')
  .action(showCommand);

program.on('command:*', ([unknown]) => {
  ui.error(`Unknown command: ${unknown}`);
  ui.info('Run `claude-sync --help` to see available commands.');
  process.exit(1);
});

program.parse();
