import "reflect-metadata";

import { createApp } from "./app.js";
import { configOrExit } from "./bootstrap.js";

const config = configOrExit();
const app = await createApp(config);
await app.listen(config.port);
