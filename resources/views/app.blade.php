@php
    // SEO: só as páginas públicas (apresentação, entrar, criar conta, termos e privacidade) entram no Google;
    // o resto do app fica fora da busca.
    $site = rtrim(config('app.url'), '/');
    $paginaInicial = request()->routeIs('dashboard') && auth()->guest();
    $indexavel = $paginaInicial || request()->routeIs('login', 'register', 'legal.termos', 'legal.privacidade');
    $titulo = match (true) {
        request()->routeIs('register') => 'Criar conta grátis | GlamFinanças',
        request()->routeIs('login') => 'Entrar | GlamFinanças',
        request()->routeIs('legal.termos') => 'Termos de Uso | GlamFinanças',
        request()->routeIs('legal.privacidade') => 'Política de Privacidade e LGPD | GlamFinanças',
        default => 'GlamFinanças | Controle financeiro pessoal e familiar grátis',
    };
    $descricao = 'Organize receitas, despesas, cartões de crédito e parcelamentos em um só lugar. '
        .'Painel do mês por pessoa e categoria, lançamentos compartilhados com a família e uso grátis.';
    $imagem = $site.'/brand/compartilhamento.jpg';
    $canonica = $site.'/'.ltrim(request()->path() === '/' ? '' : request()->path(), '/');
    $dadosEstruturados = [
        '@context' => 'https://schema.org',
        '@type' => 'WebApplication',
        'name' => 'GlamFinanças',
        'url' => $site,
        'description' => $descricao,
        'image' => $imagem,
        'inLanguage' => 'pt-BR',
        'applicationCategory' => 'FinanceApplication',
        'operatingSystem' => 'Web',
        'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'BRL'],
        'featureList' => [
            'Receitas e despesas por mês',
            'Cartões de crédito e parcelamentos',
            'Painel por pessoa e categoria',
            'Lançamentos compartilhados com a família',
            'Importação de planilhas e Google Sheets',
        ],
        'author' => [
            '@type' => 'Person',
            'name' => 'Raiany Souza',
            'url' => 'https://meu-portfolio.vyrasolutions.com.br',
        ],
    ];
@endphp
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $titulo }}</title>
    <meta name="description" content="{{ $descricao }}">
    @if ($indexavel)
        <meta name="robots" content="index, follow, max-image-preview:large">
        <link rel="canonical" href="{{ $canonica }}">
    @else
        <meta name="robots" content="noindex, nofollow">
    @endif

    <meta property="og:type" content="website">
    <meta property="og:site_name" content="GlamFinanças">
    <meta property="og:locale" content="pt_BR">
    <meta property="og:title" content="{{ $titulo }}">
    <meta property="og:description" content="{{ $descricao }}">
    <meta property="og:url" content="{{ $canonica }}">
    <meta property="og:image" content="{{ $imagem }}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="GlamFinanças: suas finanças pessoais e da família em um só lugar">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{{ $titulo }}">
    <meta name="twitter:description" content="{{ $descricao }}">
    <meta name="twitter:image" content="{{ $imagem }}">

    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png">
    <link rel="icon" type="image/png" sizes="192x192" href="/brand/favicon-192.png">
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
    <meta name="theme-color" content="#0B1F3A">
    {{-- Atalho na tela inicial do celular: abre direto no lançamento rápido --}}
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="GlamFinanças">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    @if (config('services.google_analytics.id'))
        <meta name="ga-id" content="{{ config('services.google_analytics.id') }}">
    @endif

    @if ($indexavel)
        <script type="application/ld+json">{!! json_encode($dadosEstruturados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!}</script>
    @endif

    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body>
    @inertia
</body>
</html>
