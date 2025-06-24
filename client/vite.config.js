import { defineConfig } from 'vite';

export default defineConfig({
    base: '/',
    server: {
        host: '0.0.0.0', // Allow external access
        port: 5173,      // Specify port
        allowedHosts: [
            'honestly-becoming-octopus.ngrok-free.app',
        ]
    }
});
