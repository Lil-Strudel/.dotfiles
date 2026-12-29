import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import planMode from "../npm/node_modules/pi-code/extensions/plan-mode/index.ts";

export default function (pi: ExtensionAPI) {
  const overrides: Partial<ExtensionAPI> = {
    registerShortcut: (_key, options) => pi.registerShortcut("shift+tab", options),
    // Changing the tool list invalidates llama.cpp's prompt cache; pi-code also blocks tools per call.
    setActiveTools: () => {},
  };
  planMode(new Proxy(pi, { get: (target, key) => Reflect.get(key in overrides ? overrides : target, key) }));
}
