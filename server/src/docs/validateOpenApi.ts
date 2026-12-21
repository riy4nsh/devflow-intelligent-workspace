import path from 'node:path';
import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const specPath = path.resolve(__dirname, 'openapi.yaml');
  const api = await SwaggerParser.validate(specPath);
  const pathCount = Object.keys(api.paths ?? {}).length;
  console.log(`OpenAPI specification is valid: ${api.info.title} v${api.info.version} (${pathCount} paths)`);
}

main().catch((err) => {
  console.error('OpenAPI validation failed:', err);
  process.exit(1);
});
