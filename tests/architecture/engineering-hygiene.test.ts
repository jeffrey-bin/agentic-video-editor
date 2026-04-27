import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const readJson = <T>(relativePath: string): T => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8')) as T;
const exists = (relativePath: string): boolean => fs.existsSync(path.join(root, relativePath));
const read = (relativePath: string): string => fs.readFileSync(path.join(root, relativePath), 'utf8');

type PackageJson = {
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: string;
  engines?: Record<string, string>;
};

describe('engineering hygiene', () => {
  it('keeps local quality commands in package scripts', () => {
    const pkg = readJson<PackageJson>('package.json');

    expect(pkg.packageManager).toMatch(/^pnpm@/);
    expect(pkg.engines?.node).toBeTruthy();
    expect(pkg.engines?.pnpm).toBeTruthy();
    expect(pkg.scripts?.lint).toBe('eslint . --max-warnings=0');
    expect(pkg.scripts?.['lint:fix']).toBe('eslint . --fix');
    expect(pkg.scripts?.format).toBe('prettier --check "**/*.{ts,tsx,js,mjs,cjs,json,css,html,yaml,yml}"');
    expect(pkg.scripts?.['format:write']).toBe('prettier --write "**/*.{ts,tsx,js,mjs,cjs,json,css,html,yaml,yml}"');
    expect(pkg.scripts?.quality).toBe('pnpm lint && pnpm typecheck && pnpm test');
    expect(pkg.scripts?.['quality:full']).toBe('pnpm quality && pnpm test:playwright');
    expect(pkg.scripts?.prepare).toBe('husky');
  });

  it('declares lint, format, and commit tooling dependencies', () => {
    const pkg = readJson<PackageJson>('package.json');
    const devDependencies = pkg.devDependencies ?? {};

    for (const dependency of [
      '@commitlint/cli',
      '@commitlint/config-conventional',
      '@eslint/js',
      'eslint',
      'eslint-config-prettier',
      'eslint-plugin-react-hooks',
      'eslint-plugin-react-refresh',
      'globals',
      'husky',
      'lint-staged',
      'prettier',
      'typescript-eslint'
    ]) {
      expect(devDependencies[dependency], dependency).toBeTruthy();
    }
  });

  it('keeps root engineering configuration explicit', () => {
    for (const file of [
      'eslint.config.mjs',
      '.prettierrc.json',
      '.prettierignore',
      '.editorconfig',
      'commitlint.config.cjs',
      'lint-staged.config.cjs',
      '.husky/pre-commit',
      '.husky/commit-msg'
    ]) {
      expect(exists(file), file).toBe(true);
    }
  });

  it('routes staged files and commit messages through local tools', () => {
    expect(read('lint-staged.config.cjs')).toContain('eslint --fix --max-warnings=0');
    expect(read('lint-staged.config.cjs')).toContain('prettier --write');
    expect(read('.husky/pre-commit')).toContain('pnpm exec lint-staged');
    expect(read('.husky/commit-msg')).toContain('pnpm exec commitlint --edit "$1"');
    expect(read('commitlint.config.cjs')).toContain('@commitlint/config-conventional');
  });
});
