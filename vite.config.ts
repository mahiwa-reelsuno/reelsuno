import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and local @ffmpeg/core WASM assets into dist/ so
      // root-relative URLs work identically in dev, Cloud Run, and Firebase Hosting.
      {
        name: 'copy-unbundled-src-and-ffmpeg-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const ffmpegCoreDir = path.resolve(__dirname, 'node_modules/@ffmpeg/core/dist/esm');
          const distFfmpegDir = path.resolve(distDir, 'ffmpeg');
          if (fs.existsSync(distDir) && fs.existsSync(ffmpegCoreDir)) {
            fs.mkdirSync(distFfmpegDir, {recursive: true});
            for (const file of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) {
              const srcFile = path.resolve(ffmpegCoreDir, file);
              if (fs.existsSync(srcFile)) {
                fs.cpSync(srcFile, path.resolve(distFfmpegDir, file), {force: true});
              }
            }
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'mp4-muxer'],
      exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.ENABLE_HMR === 'true',
      ws: process.env.ENABLE_HMR === 'true' ? {} : false,
      watch: process.env.ENABLE_HMR === 'true' ? {} : null,
    },
  };
});
