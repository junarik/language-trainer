import { defineConfig } from "vite";
import { chatgptLocalPlugin } from './server/chatgpt/vitePlugin.js';

export default defineConfig(({mode}) => ({
  base: './',
  plugins: mode === 'chatgpt' ? [chatgptLocalPlugin()] : [],
  ...(mode === 'chatgpt' ? { server: { host:'127.0.0.1', port:5173, strictPort:true, cors:false, fs:{deny:['**/.env','**/.env.*','**/*.{crt,pem}','**/.git/**','**/.language-trainer/**']} } } : {})
}));
