import { buildApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = await buildApp({ config });
await app.listen({ port: config.PORT, host: config.HOST });
app.log.info(`mode=${config.DATA_MODE} assistant=${config.ANTHROPIC_API_KEY ? 'on' : 'off'}`);
