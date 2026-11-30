// CORS das edge functions chamadas pela app. Só afeta browsers (build Web);
// a app nativa não envia Origin e não é afetada.
//
// deskmint.app redireciona (307) para www.deskmint.app, por isso a build Web
// corre em www. As duas origens são aceites e a resposta devolve a origem do
// pedido. Uma origem fora da lista recebe a primeira, e o browser bloqueia.
// Por isso `expo start --web` em localhost contra as funções de produção
// falha por CORS: testar a Web contra o deploy, ou na app nativa.
export const ALLOWED_ORIGINS = ["https://www.deskmint.app", "https://deskmint.app"] as const;

export function corsHeaders(req: Request, methods = "POST, OPTIONS"): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = (ALLOWED_ORIGINS as readonly string[]).includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": methods,
    "Vary": "Origin",
  };
}
