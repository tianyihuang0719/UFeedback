import { createAIApp } from "./app.js";
import { listen } from "../src/services.js";
listen(createAIApp(), "ai");
