import { registerHooks } from 'node:module';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = process.cwd();

function isFile(p) {
    try {
        return statSync(p).isFile();
    } catch {
        return false;
    }
}

function resolveTs(basePath) {
    for (const c of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
        if (isFile(c)) return pathToFileURL(c).href;
    }
    return null;
}

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === 'server-only') {
            return { shortCircuit: true, url: 'data:text/javascript,export default {};' };
        }
        if (specifier.startsWith('@/')) {
            const url = resolveTs(path.join(root, specifier.slice(2)));
            if (url) return { shortCircuit: true, url };
        }
        if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
            const parentFile = fileURLToPath(context.parentURL);
            // Only intercept extensionless relative imports inside our own source/test files, not node_modules.
            if (!parentFile.includes(`${path.sep}node_modules${path.sep}`)) {
                const url = resolveTs(path.resolve(path.dirname(parentFile), specifier));
                if (url) return { shortCircuit: true, url };
            }
        }
        return nextResolve(specifier, context);
    },
});
