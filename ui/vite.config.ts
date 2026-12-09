import { defineConfig } from "vite";

// `npm run dev` serves the plugin from http://localhost:5173 while you work on
// it. The dashboard imports the module from another origin, so the server must
// allow it with an Access-Control-Allow-Origin header.
export default defineConfig({
    server: {
        port: 5173,
        strictPort: true,
        headers: { "Access-Control-Allow-Origin": "*" },
        // The dashboard is reloaded by hand, so the HMR client is of no use: it
        // would try to reach Home Assistant rather than this server.
        hmr: false,
    },
    build: {
        // `npm run build` writes one ES module into the integration, which serves
        // it from its own static path. The directory is the one the integration
        // declares as `WWW_DIR`, and it holds nothing but this bundle, so emptying
        // it on each build cannot lose a neighbouring asset.
        outDir: "../custom_components/vtherm_auto_fan_extended/www",
        emptyOutDir: true,
        lib: {
            // The key is the name of the emitted file: it must stay equal to the
            // `BUNDLE_NAME` of the integration, which builds the served URL from it.
            entry: { "vtherm-auto-fan-extended": "src/main.ts" },
            formats: ["es"],
            fileName: (_format, name) => `${name}.js`,
        },
        rollupOptions: {
            // The dashboard page defines no import map, so a bare `@vtherm/dashboard-sdk`
            // specifier cannot be resolved by the browser and the module would fail to
            // import. The SDK is therefore bundled rather than externalised. It is
            // stateless: it types the definition and, at registration time, reads the
            // registry that the dashboard puts on `globalThis`, so a second copy
            // cannot diverge from it.
            output: { chunkFileNames: "chunks/[name]-[hash].js" },
        },
    },
});
