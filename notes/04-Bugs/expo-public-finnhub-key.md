---
tipo: bug
estado: aberto
sentry: 
criado: 2026-09-18
---
# Chave da Finnhub exposta no APK

**Como reproduzir:** extrair o bundle JS de qualquer APK publicado — `EXPO_PUBLIC_FINNHUB_KEY` aparece em texto.
**Esperado vs. atual:** esperado nenhuma chave de servidor no cliente; atual a chave é a mesma do `FINNHUB_KEY` do servidor.
**Causa:** `hooks/useTickerBarQuotes.ts`, `lib/newsApi.ts` e `hooks/useTickerSearch.ts` chamam a Finnhub diretamente. Qualquer `EXPO_PUBLIC_*` é pública.
**Correção:** proxy no servidor e só depois regenerar a chave — ver [[03-Decisoes/finnhub-proxy-pendente]]. Planeado para a 1.7.0: [[02-Features/finnhub-proxy]].

**Também no site (confirmado a 22 nov 2026):** o bundle servido por `www.deskmint.app` (Vercel) tem a chave 3 vezes. Basta abrir o site e ver o JS: não é preciso descompilar nada. Sai quando o Vercel publicar o código sem a chave (commit `dd48fc5` em diante). A chave antiga continua válida até ao Regenerate.

**1 dez 2026:** chave regenerada e secret `FINNHUB_KEY` atualizado; nenhuma cópia local da chave antiga. Mais tarde no mesmo dia: a chave antiga já dá "Invalid API key" e a variável saiu do EAS. Falta apagar `EXPO_PUBLIC_FINNHUB_KEY` do Vercel (não tem efeito: o código já não a lê); depois disso, fechar este bug. Ver [[02-Features/finnhub-proxy]].
