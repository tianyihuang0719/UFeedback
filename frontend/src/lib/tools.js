export function toolUseRows(toolsUsed) {
  if (!Array.isArray(toolsUsed)) return [];
  return toolsUsed
    .filter((item) => item && typeof item.tool === "string" && item.tool)
    .map((item) => ({
      tool: item.tool,
      service: typeof item.service === "string" ? item.service : "",
      args: JSON.stringify(item.args && typeof item.args === "object" ? item.args : {}),
    }));
}
