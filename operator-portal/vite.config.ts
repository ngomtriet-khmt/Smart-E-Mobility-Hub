import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

// ui-common được import trực tiếp từ mã nguồn TypeScript (thư viện dùng chung, quy tắc 1 của Development view).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@ehub/ui-common': path.resolve(__dirname, '../ui-common/src') },
  },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(__dirname, '..')] },
  },
});
