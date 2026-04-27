import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

const rendererSrc = resolve(__dirname, 'electron/renderer/src');
const sharedSrc = resolve(__dirname, 'packages/shared');

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@renderer': rendererSrc,
        '@shared': sharedSrc
      }
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'electron/main/main.ts')
        }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ['zod'] })],
    ssr: {
      noExternal: true
    },
    resolve: {
      alias: {
        '@shared': sharedSrc
      }
    },
    build: {
      rollupOptions: {
        external: ['electron'],
        input: {
          preload: resolve(__dirname, 'electron/preload/index.ts')
        },
        output: {
          format: 'cjs',
          entryFileNames: '[name].cjs'
        }
      }
    }
  },
  renderer: {
    root: resolve(__dirname, 'electron/renderer'),
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rendererSrc,
        '@shared': sharedSrc
      }
    },
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'electron/renderer/index.html')
      }
    }
  }
});
