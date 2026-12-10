import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";

import { configOrExit } from "./bootstrap.js";
import { WorkerModule } from "./worker.module.js";

const config = configOrExit();
const worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
  bufferLogs: true,
});
worker.useLogger(worker.get(Logger));
worker.enableShutdownHooks();
worker.get(Logger).log("Worker started");
