import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import web from "../npm/node_modules/pi-code/extensions/web.ts";

export default function (pi: ExtensionAPI) {
  // DuckDuckGo serves a bot check that pi-code reports as "No results found".
  const registerTool: ExtensionAPI["registerTool"] = (tool) => {
    if (tool.name !== "web_search") pi.registerTool(tool);
  };
  web(new Proxy(pi, { get: (target, key) => (key === "registerTool" ? registerTool : Reflect.get(target, key)) }));
}
