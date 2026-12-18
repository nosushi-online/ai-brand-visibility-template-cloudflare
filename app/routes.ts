import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/marketing.tsx"),
  route("app", "routes/layout.tsx", [
    index("routes/results.tsx"),
    route("prompts", "routes/prompts.tsx"),
    route("models", "routes/models.tsx"),
    route("setup", "routes/setup.tsx"),
  ]),
] satisfies RouteConfig;
