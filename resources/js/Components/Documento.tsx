import React from 'react';
import {Link, usePage} from '@inertiajs/react';
import {ArrowLeft} from 'lucide-react';
import Logo from './Logo';
import {abrirPreferenciasCookies} from './AvisoCookies';

export type Legal = {versao: string; atualizado_em: string; responsavel: string; documento?: string; cidade: string; email: string};

/** Layout de leitura dos documentos legais (Termos de Uso e Política de Privacidade). */
export default function Documento({titulo, resumo, legal, children}: {titulo: string; resumo: string; legal: Legal; children: React.ReactNode}) {
  const logado = !!(usePage().props as any).auth?.user;
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" aria-label="GlamFinanças, início"><Logo className="h-8 w-auto"/></Link>
          <Link href={logado ? '/' : '/criar-conta'} className="flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-900">
            <ArrowLeft size={16}/>{logado ? 'Voltar ao painel' : 'Voltar'}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <h1 className="text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">{titulo}</h1>
        <p className="mt-3 text-sm text-slate-500">Versão {legal.versao}, atualizada em {legal.atualizado_em}.</p>
        <p className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-5 leading-relaxed text-slate-700">{resumo}</p>
        <article className="doc mt-10 space-y-8 leading-relaxed text-slate-700">{children}</article>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-slate-500">
          <p>{legal.responsavel}{legal.documento ? `, ${legal.documento}` : ''}, {legal.cidade}</p>
          <nav className="flex flex-wrap gap-4" aria-label="Documentos">
            <Link href="/termos" className="hover:text-brand-700">Termos de Uso</Link>
            <Link href="/privacidade" className="hover:text-brand-700">Privacidade</Link>
            <button type="button" onClick={abrirPreferenciasCookies} className="hover:text-brand-700">Preferências de cookies</button>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Seção numerada de um documento (a numeração é a ordem real das cláusulas). */
export function Secao({n, titulo, children}: {n: number; titulo: string; children: React.ReactNode}) {
  return (
    <section aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className="text-xl font-bold text-brand-900">{n}. {titulo}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function Lista({itens}: {itens: React.ReactNode[]}) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-500">{itens.map((i, k) => <li key={k}>{i}</li>)}</ul>;
}
