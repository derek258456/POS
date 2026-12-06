import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相對路徑 base: './'，確保可免修改直接部署至 GitHub Pages 子路徑或 Vercel 根路徑
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    host: true,
  },
});
