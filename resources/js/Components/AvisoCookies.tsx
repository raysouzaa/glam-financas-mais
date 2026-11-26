import React from 'react';
import {Cookie} from 'lucide-react';
import {router} from '@inertiajs/react';

/**
 * Aviso de cookies (LGPD). Cookies essenciais (sessão e CSRF) sempre funcionam;
 * o Google Analytics só é carregado depois que a pessoa clica em "Aceitar todos".
 * O ID do GA vem da meta tag "ga-id" (GOOGLE_ANALYTICS_ID no .env); sem ID, nada aparece.
 * A escolha fica no cookie "glam_cookies" ("todos" ou "essenciais") por 12 meses.
 * O aviso só abre sozinho na página de apresentação (componente "Inicio"); dentro do sistema
 * ele só aparece se a pessoa clicar em "Preferências de cookies".
 */

const COOKIE = 'glam_cookies';
const EVENTO = 'glam:preferencias-cookies';

const lerEscolha = () => document.cookie.split('; ').find(c => c.startsWith(`${COOKIE}=`))?.split('=')[1] as 'todos' | 'essenciais' | undefined;
const gravarEscolha = (v: 'todos' | 'essenciais') => {
  document.cookie = `${COOKIE}=${v}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
};
const idAnalytics = () => document.querySelector<HTMLMetaElement>('meta[name="ga-id"]')?.content || '';
const PAGINA_DO_AVISO = 'Inicio';
const paginaInicial = () => {
  try { return JSON.parse(document.getElementById('app')?.dataset.page || '{}').component as string | undefined; } catch { return undefined; }
};

/** Abre de novo o aviso para a pessoa mudar a escolha (links "Preferências de cookies"). */
export function abrirPreferenciasCookies() {
  window.dispatchEvent(new Event(EVENTO));
}

declare global { interface Window { dataLayer: unknown[]; gtag?: (...args: unknown[]) => void } }

// Páginas com código secreto no endereço (redefinir senha, confirmar e-mail): o Analytics
// nunca carrega nelas, para o token não ir para o Google junto com a URL.
const PAGINA_SENSIVEL = /^\/(redefinir-senha|email)\//;

function carregarAnalytics(id: string) {
  if (!id || window.gtag || PAGINA_SENSIVEL.test(location.pathname)) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'});
  window.gtag('js', new Date());
  // GA4 conta as trocas de página do Inertia sozinho (histórico do navegador).
  window.gtag('config', id);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

function desligarAnalytics() {
  window.gtag?.('consent', 'update', {analytics_storage: 'denied'});
  // Apaga os cookies do GA que já existirem neste domínio e no domínio pai.
  const partes = location.hostname.split('.');
  const dominios = ['', location.hostname, ...partes.map((_, i) => '.' + partes.slice(i).join('.')).slice(0, -1)];
  document.cookie.split('; ').map(c => c.split('=')[0]).filter(n => n === '_ga' || n.startsWith('_ga_')).forEach(nome => {
    dominios.forEach(d => { document.cookie = `${nome}=; Max-Age=0; Path=/${d ? `; Domain=${d}` : ''}`; });
  });
}

export default function AvisoCookies() {
  const [aberto, setAberto] = React.useState(false);
  const id = React.useMemo(idAnalytics, []);

  React.useEffect(() => {
    if (!id) return;
    const escolha = lerEscolha();
    if (escolha === 'todos') carregarAnalytics(id);
    // Abre sozinho só na apresentação, para quem ainda não escolheu; ao sair dela, o aviso some.
    const conferir = (componente?: string) => setAberto(!lerEscolha() && componente === PAGINA_DO_AVISO);
    conferir(paginaInicial());
    const pararDeOuvir = router.on('navigate', e => conferir(e.detail.page.component));
    const reabrir = () => setAberto(true);
    window.addEventListener(EVENTO, reabrir);
    return () => { pararDeOuvir(); window.removeEventListener(EVENTO, reabrir); };
  }, [id]);

  if (!id || !aberto) return null;

  const escolher = (v: 'todos' | 'essenciais') => {
    gravarEscolha(v);
    if (v === 'todos') carregarAnalytics(id); else desligarAnalytics();
    setAberto(false);
  };

  return (
    <div role="dialog" aria-modal="false" aria-labelledby="cookies-titulo"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/20 sm:inset-x-6 sm:bottom-6 motion-safe:animate-[cookiesSobe_.35s_ease-out]">
      <style>{'@keyframes cookiesSobe{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}'}</style>
      <div className="flex gap-4">
        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 sm:grid"><Cookie size={22}/></span>
        <div>
          <h2 id="cookies-titulo" className="font-bold text-brand-900">Sua privacidade</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Usamos cookies essenciais para o login funcionar. Com a sua permissão, também usamos cookies de análise do Google para entender
            quantas pessoas visitam o site e de onde vêm, sem identificar você. Saiba mais na{' '}
            <a href="/privacidade" className="font-semibold text-brand-700 underline">Política de Privacidade</a>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => escolher('todos')} className="btn-primary text-sm">Aceitar todos</button>
            <button type="button" onClick={() => escolher('essenciais')} className="btn-plain text-sm">Só os essenciais</button>
          </div>
        </div>
      </div>
    </div>
  );
}
