// Temporary deployment bridge: synchronize empty resource bindings; remove after deployment.
export default { fetch(request, env) { return env.ASSETS.fetch(request); } };
