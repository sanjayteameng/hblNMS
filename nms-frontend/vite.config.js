import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0', // Allows access from any device on the network
    port: 3000, // Ensure the port is correct
    strictPort: true, // Ensures it doesn’t switch ports if 5176 is busy
  },
});
