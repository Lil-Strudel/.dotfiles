import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// pi-code starts subagents on pi's default model, which makes llama.cpp swap models and drop the main chat's cache.
export default function (pi: ExtensionAPI) {
  if (process.env.PI_CODE_SUBAGENT === "1") {
    pi.on("session_start", async (_event, ctx) => {
      if (process.argv.includes("--model")) return;
      const [provider, ...id] = (process.env.PI_PARENT_MODEL ?? "").split("/");
      const model = ctx.modelRegistry.find(provider, id.join("/"));
      if (model) await pi.setModel(model);
    });
    return;
  }

  const publish = (model?: { provider: string; id: string }) => {
    if (model) process.env.PI_PARENT_MODEL = `${model.provider}/${model.id}`;
  };
  pi.on("session_start", (_event, ctx) => publish(ctx.model));
  pi.on("model_select", (event) => publish(event.model));
}
