import { defineConfig } from 'vite';

const apiProxy = {
  target: 'http://127.0.0.1:4180',
  changeOrigin: true,
  configure(proxy) {
    proxy.on('proxyReq', (outgoing, incoming) => {
      const origin = incoming.headers.origin;
      if (origin === 'http://' + incoming.headers.host) outgoing.setHeader('Origin', 'http://127.0.0.1:4180');
    });
  },
};

export default defineConfig({
  server: {
    fs: { deny: ['**/.local/**', '**/.env*', '**/.git/**', '**/backups/**', '**/*.{crt,pem}'] },
    proxy: { '/api': apiProxy },
  },
  preview: { proxy: { '/api': apiProxy } },
  build: {
    rollupOptions: {
      input: { desk: 'index.html', legacyDesk: 'desk.html' },
    },
  },
});
