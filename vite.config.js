import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig(({ command, isPreview }) => ({
    root: "site",
    publicDir: "../public",
    resolve: {
        alias: {
            "/src": resolve("src")
        }
    },

    base: command === "serve" && !isPreview ? "/" : "./",
    build: {
        outDir: "../dist",
        emptyOutDir: true,
        rollupOptions: {
            input: {
                home: resolve("site/index.html"),
                jobs: resolve("site/jobs.html"),
                details: resolve("site/job-details.html"),
                apply: resolve("site/apply.html")
            }
        }
    },
    server: {
        host: "0.0.0.0",
        port: 5173,
        strictPort: true,
        fs: { allow: [resolve(".")] },
        proxy: {
            "/api": {
                // Use the same IPv6 loopback address as the Codespaces API.
                // The backend listens in dual-stack mode for IPv4 clients too.
                target: "http://[::1]:5174",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api(?=\/|$)/, "")
            }
        }
    },
    preview: { host: "0.0.0.0", port: 4173, strictPort: true }
    
}));
