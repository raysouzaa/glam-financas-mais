import React from 'react';
import {Link} from '@inertiajs/react';
import Documento, {Legal, Lista, Secao} from '../Components/Documento';
import {abrirPreferenciasCookies} from '../Components/AvisoCookies';

export default function Privacidade({legal, analytics}: {legal: Legal; analytics: boolean}) {
  const email = <a href={`mailto:${legal.email}`} className="font-semibold text-brand-700 underline">{legal.email}</a>;
  const celula = 'border-b border-slate-200 px-3 py-2.5 text-left align-top';
  return (
    <Documento
      titulo="Política de Privacidade"
      legal={legal}
      resumo="Em resumo: usamos seus dados só para fazer o GlamFinanças funcionar e mantê-lo seguro. Não vendemos dados. Cada conta vê apenas o próprio financeiro. Cookies de análise só são usados se você aceitar, e você pode pedir acesso, correção ou exclusão dos seus dados quando quiser."
    >
      <Secao n={1} titulo="Quem cuida dos seus dados">
        <p>
          A controladora dos dados pessoais tratados no GlamFinanças, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018), é{' '}
          {legal.responsavel}{legal.documento ? `, ${legal.documento}` : ''}, com sede em {legal.cidade}. O canal do encarregado pelo tratamento de
          dados pessoais é o e-mail {email}.
        </p>
      </Secao>

      <Secao n={2} titulo="Quais dados coletamos">
        <Lista itens={[
          <><b>Dados de cadastro:</b> nome, e-mail, CPF e senha. A senha nunca fica guardada como você digitou: armazenamos apenas um código irreversível (hash) gerado a partir dela.</>,
          <><b>Dados que você lança:</b> receitas, despesas, parcelas, categorias, contas, cartões (nome e, se você quiser, os quatro últimos dígitos, nunca o número completo) e pessoas que você cadastra, com o CPF delas quando informado.</>,
          <><b>Dados de uso e segurança:</b> data e hora de entrada e saída, alterações feitas na conta e o histórico dessas alterações, para segurança e auditoria.</>,
          <><b>WhatsApp (se você conectar):</b> o número do seu WhatsApp e as mensagens que você manda para o GlamFinanças, para transformar cada uma em lançamento e responder. Guardamos o texto da resposta e o registro de cada mensagem, para não lançar a mesma mensagem duas vezes.</>,
          <><b>Cookies:</b> os essenciais para o login funcionar e, só com a sua permissão, cookies de análise (veja a seção 8).</>,
        ]}/>
        <p>Não coletamos dados bancários, senhas de banco, número completo de cartão nem dados sensíveis como saúde, religião ou biometria.</p>
      </Secao>

      <Secao n={3} titulo="Para que usamos e com qual base legal">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className={celula}>Finalidade</th><th className={celula}>Base legal (LGPD, art. 7º)</th></tr></thead>
            <tbody>
              <tr><td className={celula}>Criar e manter sua conta, guardar seus lançamentos e mostrar os painéis</td><td className={celula}>Execução de contrato (inciso V)</td></tr>
              <tr><td className={celula}>Usar o CPF para identificar a conta, evitar contas duplicadas e permitir o compartilhamento com quem cadastrou você</td><td className={celula}>Execução de contrato (inciso V)</td></tr>
              <tr><td className={celula}>Enviar e-mails de confirmação de conta e de troca de senha</td><td className={celula}>Execução de contrato (inciso V)</td></tr>
              <tr><td className={celula}>Receber suas mensagens no WhatsApp, lançar o que você mandou e responder</td><td className={celula}>Execução de contrato (inciso V), a partir do momento em que você conecta o número</td></tr>
              <tr><td className={celula}>Registrar acessos e alterações para segurança, prevenção de fraude e auditoria</td><td className={celula}>Legítimo interesse (inciso IX) e cumprimento de obrigação legal (inciso II)</td></tr>
              <tr><td className={celula}>Medir visitas e de onde vêm os acessos para melhorar o produto</td><td className={celula}>Consentimento (inciso I), que você pode retirar a qualquer momento</td></tr>
            </tbody>
          </table>
        </div>
      </Secao>

      <Secao n={4} titulo="Com quem compartilhamos">
        <p>Não vendemos nem alugamos dados pessoais. Eles só saem do GlamFinanças nos casos abaixo:</p>
        <Lista itens={[
          <><b>Pessoas que você autoriza:</b> se alguém cadastra você pelo CPF e você aceita o compartilhamento, essa pessoa e você veem, só para leitura, os lançamentos feitos para você. Seus outros dados continuam privados. Você pode desfazer o vínculo em Meu perfil.</>,
          <><b>Prestadores de serviço:</b> a infraestrutura de servidores onde o sistema roda, o serviço que envia os e-mails da conta, a Meta (dona do WhatsApp), se você conectar o seu número, e, se você aceitar os cookies de análise, o Google Analytics. Eles só tratam os dados necessários para prestar o serviço.</>,
          <><b>Autoridades:</b> quando houver obrigação legal ou ordem judicial.</>,
        ]}/>
        <p>Alguns desses prestadores, como o Google e a Meta, podem guardar dados em servidores fora do Brasil, com as garantias previstas na LGPD.</p>
      </Secao>

      <Secao n={5} titulo="Como protegemos os dados">
        <Lista itens={[
          'Conexão sempre criptografada (HTTPS) entre o seu navegador e o servidor.',
          'Senhas guardadas apenas como hash, e regras de senha forte no cadastro.',
          'Isolamento por conta: toda leitura e gravação confere se o dado pertence a quem está logado.',
          'Confirmação de e-mail obrigatória e limite de tentativas de login.',
          'Registro de alterações (auditoria) e cópias de segurança diárias do banco de dados.',
          'Acesso aos servidores restrito à responsável pelo sistema.',
        ]}/>
        <p>Nenhum sistema é 100% imune a falhas. Se acontecer um incidente de segurança que possa trazer risco a você, avisaremos você e a ANPD, como manda a lei.</p>
      </Secao>

      <Secao n={6} titulo="Por quanto tempo guardamos">
        <p>
          Guardamos seus dados enquanto a sua conta existir. Se você pedir a exclusão, apagamos ou anonimizamos os dados da conta, exceto o que
          precisarmos manter para cumprir obrigações legais ou exercer direitos em processos. As cópias de segurança antigas são substituídas
          automaticamente no ciclo normal de rotação.
        </p>
        <p>O registro das mensagens recebidas pelo WhatsApp é apagado automaticamente depois de 90 dias. Os lançamentos criados por elas continuam na sua conta.</p>
      </Secao>

      <Secao n={7} titulo="Seus direitos">
        <p>Pela LGPD (art. 18), você pode pedir, a qualquer momento:</p>
        <Lista itens={[
          'confirmação de que tratamos seus dados e acesso a eles;',
          'correção de dados incompletos, inexatos ou desatualizados;',
          'anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desacordo com a lei;',
          'portabilidade dos seus dados;',
          'eliminação dos dados tratados com o seu consentimento e informação sobre com quem eles foram compartilhados;',
          'revogação do consentimento, como os cookies de análise.',
        ]}/>
        <p>
          Para isso, escreva para {email} usando o e-mail da sua conta. Respondemos em até 15 dias. Você também pode reclamar à Autoridade
          Nacional de Proteção de Dados (ANPD).
        </p>
      </Secao>

      <Secao n={8} titulo="Cookies">
        <p>Cookies são pequenos arquivos guardados no seu navegador. Usamos dois tipos:</p>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className={celula}>Cookie</th><th className={celula}>Para quê</th><th className={celula}>Tipo</th></tr></thead>
            <tbody>
              <tr><td className={celula}><code>financaplus_session</code>, <code>XSRF-TOKEN</code></td><td className={celula}>Manter você logado e proteger os formulários contra ataques</td><td className={celula}>Essencial</td></tr>
              <tr><td className={celula}><code>glam_cookies</code></td><td className={celula}>Lembrar a sua escolha sobre cookies</td><td className={celula}>Essencial</td></tr>
              <tr><td className={celula}><code>_ga</code>, <code>_ga_*</code></td><td className={celula}>Google Analytics: contar visitas, páginas vistas e de onde vem o acesso (cidade aproximada, site de origem, tipo de aparelho), sem identificar você pelo nome</td><td className={celula}>Análise, só com permissão</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Os cookies essenciais não podem ser desligados, porque sem eles o login não funciona. Os de análise só são ativados se você clicar em
          "Aceitar todos" no aviso de cookies.{' '}
          {analytics
            ? <>Você pode mudar sua escolha quando quiser em <button type="button" onClick={abrirPreferenciasCookies} className="font-semibold text-brand-700 underline">Preferências de cookies</button>.</>
            : <>No momento, os cookies de análise estão desativados no GlamFinanças.</>}
        </p>
      </Secao>

      <Secao n={9} titulo="Idade mínima">
        <p>O GlamFinanças é destinado a maiores de 18 anos. Não coletamos de propósito dados de crianças e adolescentes.</p>
      </Secao>

      <Secao n={10} titulo="Mudanças nesta Política">
        <p>
          Esta Política pode ser atualizada. Quando a mudança for relevante, avisaremos pelo aplicativo ou por e-mail. Veja também os{' '}
          <Link href="/termos" className="font-semibold text-brand-700 underline">Termos de Uso</Link>.
        </p>
      </Secao>
    </Documento>
  );
}
