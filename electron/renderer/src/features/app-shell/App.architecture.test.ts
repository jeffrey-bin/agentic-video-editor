import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const readSource = (relativePath: string) => fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

const findFiles = (relativePath: string, matcher: RegExp): string[] => {
  const absolutePath = path.join(process.cwd(), relativePath);
  if (!fs.existsSync(absolutePath)) return [];

  return fs.readdirSync(absolutePath, { withFileTypes: true }).flatMap((entry) => {
    const nextRelativePath = path.join(relativePath, entry.name);
    if (entry.isDirectory()) return findFiles(nextRelativePath, matcher);
    return matcher.test(entry.name) ? [nextRelativePath] : [];
  });
};

const findTypeScriptFiles = (relativePath: string): string[] => findFiles(relativePath, /\.(ts|tsx)$/);

describe('App shell architecture', () => {
  it('keeps panel workflow internals out of App.tsx', () => {
    const source = readSource('electron/renderer/src/features/app-shell/App.tsx');

    expect(source).not.toMatch(/\bparseMediaFile\b/);
    expect(source).not.toMatch(/\bcreateProxyBackedArtifacts\b/);
    expect(source).not.toMatch(/\bapplyEditOperation\b/);
    expect(source).not.toMatch(/\bwindow\.videoWorkbench\.generateProxy\b/);
  });

  it('keeps feature-owned UI implementations out of legacy component and lib folders', () => {
    const featureFiles = [
      'electron/renderer/src/features/agent-panel/AgentPanel.tsx',
      'electron/renderer/src/features/export-panel/ExportPanel.tsx',
      'electron/renderer/src/features/logs-panel/LogsPanel.tsx',
      'electron/renderer/src/features/media-library/MediaLibraryPanel.tsx',
      'electron/renderer/src/features/preview/PreviewPanel.tsx',
      'electron/renderer/src/features/timeline/TimelinePanel.tsx',
      'electron/renderer/src/features/app-shell/App.tsx',
      'electron/renderer/src/features/app-shell/ErrorBoundary.tsx'
    ];

    for (const file of featureFiles) {
      expect(fs.existsSync(path.join(process.cwd(), file)), file).toBe(true);
    }

    expect(fs.existsSync(path.join(process.cwd(), 'src/components'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'src/lib'))).toBe(false);
  });

  it('uses electron as the application root with main preload and renderer layers', () => {
    const expectedFiles = [
      'electron/main/main.ts',
      'electron/main/ipc-handlers.ts',
      'electron/preload/index.ts',
      'electron/preload/ipc-client.ts',
      'electron/renderer/index.html',
      'electron/renderer/src/app/main.tsx'
    ];

    for (const file of expectedFiles) {
      expect(fs.existsSync(path.join(process.cwd(), file)), file).toBe(true);
    }

    expect(fs.existsSync(path.join(process.cwd(), 'src'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'electron/main.ts'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'electron/preload.ts'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'electron/main/ipc.ts'))).toBe(false);
  });

  it('keeps IPC handlers in main and the IPC bridge client in preload', () => {
    const mainHandlers = readSource('electron/main/ipc-handlers.ts');
    const preloadClient = readSource('electron/preload/ipc-client.ts');
    const preloadIndex = readSource('electron/preload/index.ts');
    const contracts = readSource('packages/shared/ipc/contracts.ts');

    expect(mainHandlers).toMatch(/ipcMain\.handle/);
    expect(mainHandlers).not.toMatch(/ipcRenderer|contextBridge/);
    expect(preloadClient).toMatch(/ipcRenderer\.invoke/);
    expect(preloadClient).not.toMatch(/ipcMain\.handle/);
    expect(preloadIndex).toMatch(/contextBridge\.exposeInMainWorld/);
    expect(contracts).not.toMatch(/from ['"]electron['"]/);
  });

  it('keeps cross-process contracts in packages/shared', () => {
    const expectedFiles = [
      'packages/shared/project/types.ts',
      'packages/shared/project/schema.ts',
      'packages/shared/ipc/video-workbench-api.ts',
      'packages/shared/ipc/contracts.ts'
    ];

    for (const file of expectedFiles) {
      expect(fs.existsSync(path.join(process.cwd(), file)), file).toBe(true);
    }

    expect(fs.existsSync(path.join(process.cwd(), 'packages/shared/src'))).toBe(false);
  });

  it('uses Tailwind as the renderer style entry and keeps feature styling inside components', () => {
    expect(fs.existsSync(path.join(process.cwd(), 'electron/renderer/src/styles/tailwind.css'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'electron/renderer/src/styles/app.css'))).toBe(false);

    const mainSource = readSource('electron/renderer/src/app/main.tsx');
    expect(mainSource).toMatch(/styles\/tailwind\.css/);
    expect(mainSource).not.toMatch(/styles\/app\.css/);

    const tailwindSource = readSource('electron/renderer/src/styles/tailwind.css');
    expect(tailwindSource).toMatch(/@import ['"]tailwindcss['"]/);
    expect(tailwindSource).not.toMatch(/features\/.+\.css/);

    expect(findFiles('electron/renderer/src/features', /\.css$/)).toEqual([]);
  });

  it('keeps the renderer sandbox enabled', () => {
    const source = readSource('electron/main/main.ts');

    expect(source).toMatch(/contextIsolation:\s*true/);
    expect(source).toMatch(/nodeIntegration:\s*false/);
    expect(source).toMatch(/sandbox:\s*true/);
    expect(source).not.toMatch(/sandbox:\s*false/);
  });

  it('uses bundled media processing binaries by default', () => {
    const source = readSource('electron/main/ffmpeg.ts');
    const pkg = JSON.parse(readSource('package.json')) as {
      build?: {
        artifactName?: string;
        asarUnpack?: string[];
        directories?: { buildResources?: string; output?: string };
        dmg?: { artifactName?: string };
        linux?: { artifactName?: string; category?: string; target?: unknown[] };
        nsis?: {
          allowToChangeInstallationDirectory?: boolean;
          createDesktopShortcut?: boolean;
          oneClick?: boolean;
          perMachine?: boolean;
        };
        win?: { artifactName?: string; target?: unknown[] };
      };
      devDependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };

    expect(source).toMatch(/BundledFfmpegProvider/);
    expect(source).toMatch(/ffmpeg-static-electron/);
    expect(source).toMatch(/ffprobe-static-electron/);
    expect(source).not.toMatch(/\|\|\s*['"]ffmpeg['"]/);
    expect(source).not.toMatch(/\|\|\s*['"]ffprobe['"]/);
    expect(pkg.devDependencies?.['electron-builder']).toBeTruthy();
    expect(pkg.scripts?.dist).toBe('pnpm build && electron-builder --publish never');
    expect(pkg.scripts?.packDir ?? pkg.scripts?.['pack:dir']).toBe('pnpm build && electron-builder --dir');
    expect(pkg.scripts?.['dist:mac']).toBe('pnpm build && electron-builder --mac --publish never');
    expect(pkg.scripts?.['dist:win']).toBe('pnpm build && electron-builder --win --publish never');
    expect(pkg.scripts?.['dist:linux']).toBe('pnpm build && electron-builder --linux --publish never');
    expect(pkg.build?.artifactName).toBe('${productName}-${version}-${os}-${arch}.${ext}');
    expect(pkg.build?.directories?.buildResources).toBe('buildResources');
    expect(pkg.build?.directories?.output).toBe('release');
    expect(pkg.build?.dmg?.artifactName).toBe('${productName}-${version}-mac-${arch}.${ext}');
    expect(pkg.build?.win?.artifactName).toBe('${productName}-${version}-win-${arch}.${ext}');
    expect(pkg.build?.linux?.artifactName).toBe('${productName}-${version}-linux-${arch}.${ext}');
    expect(pkg.build?.linux?.category).toBe('AudioVideo');
    expect(pkg.build?.nsis).toMatchObject({
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      oneClick: false,
      perMachine: false
    });
    expect(pkg.build?.asarUnpack ?? []).toEqual(
      expect.arrayContaining(['node_modules/ffmpeg-static-electron/**', 'node_modules/ffprobe-static-electron/**'])
    );
  });

  it('defines Zod schemas for every IPC channel request and response', async () => {
    const contracts = await import('@shared/ipc/contracts');
    const apiSource = readSource('packages/shared/ipc/video-workbench-api.ts');
    const methodNames = [...apiSource.matchAll(/^\s{2}([a-zA-Z0-9]+)\(/gm)].map((match) => match[1]);
    const contractMap = contracts.videoWorkbenchContracts as Record<
      string,
      { channel: string; requestSchema: { parse: unknown }; responseSchema: { parse: unknown } }
    >;

    for (const methodName of methodNames) {
      const contract = contractMap[methodName];
      expect(contract, methodName).toBeTruthy();
      expect(contract.channel, methodName).toEqual(expect.any(String));
      expect(contract.requestSchema?.parse, methodName).toEqual(expect.any(Function));
      expect(contract.responseSchema?.parse, methodName).toEqual(expect.any(Function));
    }
  });

  it('keeps component and hook tests colocated', () => {
    const componentFiles = findTypeScriptFiles('electron/renderer/src/features')
      .filter((file) => /\.tsx$/.test(file))
      .filter((file) => !/\.test\.tsx$/.test(file))
      .filter((file) => /(Panel|App|ErrorBoundary)\.tsx$/.test(file));
    const hookFiles = findTypeScriptFiles('electron/renderer/src/features')
      .filter((file) => !/\.test\.ts$/.test(file))
      .filter((file) => /\/hooks\/use[A-Z][^/]+\.ts$/.test(file));

    for (const file of [...componentFiles, ...hookFiles]) {
      const base = file.replace(/\.tsx?$/, '');
      const testPath = `${base}.test.${file.endsWith('.tsx') ? 'tsx' : 'ts'}`;
      expect(fs.existsSync(path.join(process.cwd(), testPath)), file).toBe(true);
    }
  });

  it('splits Playwright specs by editor workflow', () => {
    const expectedSpecs = [
      'tests/playwright/media-import.spec.ts',
      'tests/playwright/timeline-editing.spec.ts',
      'tests/playwright/preview.spec.ts',
      'tests/playwright/export.spec.ts',
      'tests/playwright/diagnostics.spec.ts'
    ];

    for (const file of expectedSpecs) {
      expect(fs.existsSync(path.join(process.cwd(), file)), file).toBe(true);
    }

    expect(fs.existsSync(path.join(process.cwd(), 'tests/playwright/editor-core.spec.ts'))).toBe(false);
  });

  it('does not import from a global lib layer', () => {
    const sourceFiles = [...findTypeScriptFiles('electron'), ...findTypeScriptFiles('packages'), ...findTypeScriptFiles('tests')];

    for (const file of sourceFiles) {
      const source = readSource(file);
      expect(source, file).not.toMatch(/from ['"][^'"]*(?:\/lib\/|\.\.\/lib\/|src\/lib\/)/);
    }
  });

  it('routes timeline UI edits through feature commands', () => {
    const source = readSource('electron/renderer/src/features/timeline/TimelinePanel.tsx');

    expect(source).not.toMatch(/\bapplyEditOperation\b/);
    expect(source).not.toMatch(
      /type: '(insert_clip|trim_clip|split_clip|move_clip|delete_clip|add_caption|adjust_speed|apply_transition)'/
    );
    expect(source).toMatch(/\bexecuteTimelineCommand\b/);
  });

  it('documents duck folders and the editor command pipeline', () => {
    const source = readSource('docs/ARCHITECTURE.md');

    expect(source).toMatch(/鸭子模型|duck/i);
    expect(source).toMatch(/command pipeline/i);
    expect(source).toMatch(/electron\/renderer\/src\/features\/timeline/);
  });
});
