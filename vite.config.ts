import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    optimizeDeps: {
        exclude: ['pdfjs-dist']
    },
    build: {
        // Raise the warning threshold and split large vendor chunks
        chunkSizeWarningLimit: 1500,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (id.includes('pdfjs-dist') || id.includes('pdf-lib') || id.includes('html2pdf.js') || id.includes('html2canvas')) {
                            return 'pdf-vendor'
                        }
                        return 'vendor'
                    }
                }
            }
        }
    }
})
