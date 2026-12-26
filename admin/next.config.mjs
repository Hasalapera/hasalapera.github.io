// Separate build. Never copy admin/out into the portfolio export.
export default {
  output: "export",
  trailingSlash: true,
  devIndicators: false,
  outputFileTracingRoot: new URL("../", import.meta.url).pathname,
};
