import { createGateway } from "./app.js";
import { listen } from "../src/services.js";
listen(createGateway(), "gateway");
