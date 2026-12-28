// The Worker's entry (wrangler.toml, main). Cloudflare takes every export here for a handler or a class of its own, so only
// those two are here. studio.json is written by bundle.mjs before a deploy.
import data from "./studio.json";
import { desk, worker } from "./server.mjs";

export const Desk = desk(data);
export default worker;
