import { type ExtensionAPI, renderDiff } from "@earendil-works/pi-coding-agent";
import { type Component, wrapTextWithAnsi } from "@earendil-works/pi-tui";

const COLLAPSED_LINES = 4;
const COLLAPSED_DIFF_LINES = 24;

const TOOLS: Record<string, { label: string; subject: (args: any) => string | undefined; unit?: string }> = {
  bash: { label: "Bash", subject: (a) => a.command },
  read: { label: "Read", subject: (a) => a.path, unit: "lines" },
  edit: { label: "Update", subject: (a) => a.path },
  write: { label: "Write", subject: (a) => a.path },
  grep: { label: "Search", subject: (a) => a.pattern, unit: "lines" },
  find: { label: "Search", subject: (a) => a.pattern, unit: "files" },
  ls: { label: "List", subject: (a) => a.path ?? ".", unit: "entries" },
  web_fetch: { label: "Fetch", subject: (a) => a.url, unit: "lines" },
};

class HangingText implements Component {
  private cache?: { width: number; lines: string[] };

  constructor(
    private readonly first: string,
    private readonly indent: number,
    private readonly body: string[],
  ) {}

  invalidate() {
    this.cache = undefined;
  }

  render(width: number) {
    if (this.cache?.width === width) return this.cache.lines;
    const rest = " ".repeat(this.indent);
    const wrapped = this.body.flatMap((line) => wrapTextWithAnsi(line, Math.max(1, width - this.indent)));
    const lines = wrapped.map((line, i) => (i === 0 ? this.first : rest) + line);
    this.cache = { width, lines };
    return lines;
  }
}

const oneLine = (text: string, max: number) => {
  const flat = text.trim().replace(/\s*\n\s*/g, " ⏎ ");
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

const relativeTo = (cwd: string, text: string) => text.replaceAll(`${cwd}/`, "");

const outputLines = (result: any): string[] => {
  const text = result.content
    .filter((block: any) => block.type === "text")
    .map((block: any) => block.text)
    .join("\n")
    .trimEnd();
  return text ? text.split("\n") : [];
};

export default function (pi: ExtensionAPI) {
  pi.registerToolRenderer((toolName, next) => {
    const tool = TOOLS[toolName];
    if (!tool) return next();

    return {
      renderShell: "self",

      renderCall(args, theme, context) {
        const color = context.isPartial ? "muted" : context.isError ? "error" : "success";
        const subject = oneLine(relativeTo(context.cwd, tool.subject(args ?? {}) ?? ""), context.expanded ? 2000 : 160);
        const title = theme.fg("toolTitle", theme.bold(tool.label));
        return new HangingText(theme.fg(color, "● "), 2, [`${title}(${subject})`]);
      },

      renderResult(result, { expanded, isPartial }, theme, context) {
        const elbow = theme.fg("muted", "  ⎿  ");
        const block = (lines: string[]) => new HangingText(elbow, 5, lines);
        const diff = !context.isError && (result.details as { diff?: string } | undefined)?.diff;
        const lines = diff ? renderDiff(diff).split("\n") : outputLines(result);

        if (lines.length === 0) return block([theme.fg("muted", isPartial ? "Running…" : "(No output)")]);
        if (tool.unit && !expanded && !isPartial && !context.isError) {
          return block([theme.fg("muted", `${lines.length} ${tool.unit} (${context.keyHint("app.tools.expand", "to expand")})`)]);
        }

        const styled = diff ? lines : lines.map((line) => theme.fg(context.isError ? "error" : "toolOutput", line));
        const limit = diff ? COLLAPSED_DIFF_LINES : COLLAPSED_LINES;
        if (expanded || styled.length <= limit) return block(styled);

        const hidden = theme.fg("muted", `… +${styled.length - limit} lines (${context.keyHint("app.tools.expand", "to expand")})`);
        return block(isPartial ? [hidden, ...styled.slice(-limit)] : [...styled.slice(0, limit), hidden]);
      },
    };
  });
}
