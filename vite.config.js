// @ts-check
import { defineConfig } from 'vite'
export default defineConfig({
  server: { host: '0.0.0.0', port: 5173, allowedHosts: ['.railway.app','localhost','127.0.0.1','vecadopune.online'] },
  preview: { host: '0.0.0.0', port: process.env.PORT ? parseInt(process.env.PORT) : 5173, allowedHosts: ['.railway.app','localhost','127.0.0.1','vecadopune.online'] }
})
