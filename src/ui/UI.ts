import chalk from 'chalk';
import ora, { Ora } from 'ora';

class UI {
  get c() {
    return {
      success: chalk.bold.green,
      error:   chalk.bold.red,
      warn:    chalk.bold.yellow,
      info:    chalk.cyan,
      label:   chalk.bold,
      value:   chalk.white,
      muted:   chalk.gray,
      dim:     chalk.dim,
    };
  }

  spinner(text: string): Ora {
    return ora({ text, color: 'cyan' });
  }

  success(msg: string): void {
    console.log(`${this.c.success('✓')} ${msg}`);
  }

  error(msg: string): void {
    console.error(`${this.c.error('✗')} ${msg}`);
  }

  warn(msg: string): void {
    console.log(`${this.c.warn('⚠')} ${msg}`);
  }

  info(msg: string): void {
    console.log(`${this.c.info('ℹ')} ${msg}`);
  }

  field(label: string, value: string): void {
    const formatted = value ? this.c.value(value) : this.c.dim('not set');
    console.log(`  ${this.c.label(label.padEnd(12))} ${formatted}`);
  }

  banner(): void {
    console.log();
    console.log(this.c.label('  claude-sync'));
    console.log(this.c.dim('  Sync Claude Code projects and settings across devices'));
    console.log();
  }
}

export const ui = new UI();
