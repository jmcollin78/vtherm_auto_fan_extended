import { defineConfig } from "vitest/config";

// The tests mount the Lit elements, so they need a DOM. `vite.config.ts` stays
// the build configuration: this one only adds the test environment, and Vite
// merges the two when it runs.
export default defineConfig({
    test: {
        environment: "happy-dom",
        include: ["test/**/*.test.ts"],
    },
});
