import { defineConfig } from 'vite';

export default defineConfig({
    base: '/Portfolio/',
    build: {
        rolldownOptions: { input: ['index.html', 'gallery.html', 'journals.html'] }
    }
});
