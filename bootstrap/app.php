<?php
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Console\Scheduling\Schedule;
return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', api: __DIR__.'/../routes/api.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        // Atrás do proxy reverso (Caddy) em produção: confia nos cabeçalhos X-Forwarded-*
        // para o Laravel reconhecer o HTTPS (URLs de assets e links assinados de e-mail).
        $middleware->trustProxies(at: '*');
        $middleware->web(append: [\App\Http\Middleware\HandleInertiaRequests::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // A API (integração do WhatsApp) sempre responde em JSON, inclusive erros de validação.
        $exceptions->shouldRenderJsonWhen(fn ($request) => $request->is('api/*') || $request->expectsJson());
    })
    ->withSchedule(function (Schedule $schedule): void {
        // Desligada enquanto GOOGLE_SHEETS_SYNC_ENABLED não for true (o comando manual continua funcionando).
        // Registro das mensagens do WhatsApp: guardado por 90 dias (Política de Privacidade, seção 6).
        $schedule->call(fn () => \Illuminate\Support\Facades\DB::table('whatsapp_mensagens')->where('created_at', '<', now()->subDays(90))->delete())
            ->daily()->name('whatsapp:limpar-mensagens')->withoutOverlapping();
        // Recorrentes: gera os meses que faltam até 12 meses à frente.
        $schedule->command('finance:recorrentes')->dailyAt('03:30')->withoutOverlapping();
        $schedule->command('finance:sync-sheets')->everyMinute()->withoutOverlapping()->when(fn () => config('services.google_sheets.sync_enabled'));
    })
    ->booted(function (): void {
        // Limite próprio da API do WhatsApp, separado do contador por IP das rotas públicas (login, cadastro).
        \Illuminate\Support\Facades\RateLimiter::for('whatsapp', fn () => \Illuminate\Cache\RateLimiting\Limit::perMinute(600)->by('whatsapp-api'));
    })
    ->create();
