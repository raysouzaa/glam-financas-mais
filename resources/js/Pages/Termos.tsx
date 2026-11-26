import React from 'react';
import {Link} from '@inertiajs/react';
import Documento, {Legal, Lista, Secao} from '../Components/Documento';

export default function Termos({legal}: {legal: Legal}) {
  const email = <a href={`mailto:${legal.email}`} className="font-semibold text-brand-700 underline">{legal.email}</a>;
  return (
    <Documento
      titulo="Termos de Uso"
      legal={legal}
      resumo="Em resumo: o GlamFinanças é uma ferramenta para você organizar as suas finanças. Ele não movimenta dinheiro, não é banco e não dá consultoria financeira. Você é responsável pelo que lança e por manter sua senha em segredo, e nós cuidamos dos seus dados conforme a Política de Privacidade."
    >
      <Secao n={1} titulo="Aceitação">
        <p>
          Estes Termos regulam o uso do GlamFinanças, oferecido por {legal.responsavel}{legal.documento ? `, ${legal.documento}` : ''}.
          Ao criar uma conta, você declara que leu e concorda com estes Termos e com a{' '}
          <Link href="/privacidade" className="font-semibold text-brand-700 underline">Política de Privacidade</Link>. Se não concordar, não use o serviço.
        </p>
      </Secao>

      <Secao n={2} titulo="O que é o GlamFinanças">
        <p>
          O GlamFinanças é uma aplicação web para registrar receitas, despesas, cartões, contas e parcelamentos, e acompanhar esses valores em
          painéis. Ele é uma ferramenta de organização pessoal:
        </p>
        <Lista itens={[
          'não é instituição financeira e não movimenta, guarda ou transfere dinheiro;',
          'não se conecta à sua conta bancária nem ao seu cartão: tudo o que aparece foi lançado por você ou por quem compartilhou com você;',
          'não oferece consultoria financeira, contábil, jurídica ou de investimentos. Os totais e projeções servem apenas para a sua organização.',
        ]}/>
      </Secao>

      <Secao n={3} titulo="Sua conta">
        <Lista itens={[
          'Para criar uma conta, você precisa ter 18 anos ou mais e informar dados verdadeiros, inclusive o seu próprio CPF.',
          'A conta é pessoal. Você é responsável por manter sua senha em segredo e por tudo o que for feito com o seu acesso.',
          <>Se perceber qualquer uso indevido da sua conta, troque a senha e avise pelo e-mail {email}.</>,
        ]}/>
      </Secao>

      <Secao n={4} titulo="Uso permitido">
        <p>Você concorda em não:</p>
        <Lista itens={[
          'usar o serviço para qualquer atividade ilegal ou para fraudar terceiros;',
          'tentar acessar dados de outras contas, burlar a segurança ou sobrecarregar o sistema de propósito;',
          'copiar, revender ou explorar comercialmente o serviço sem autorização;',
          'cadastrar dados de outras pessoas sem ter o direito de fazê-lo (veja a cláusula 5).',
        ]}/>
      </Secao>

      <Secao n={5} titulo="Dados de outras pessoas">
        <p>
          Você pode cadastrar pessoas (por exemplo, familiares) para separar gastos e, se quiser, informar o CPF delas. Ao fazer isso, você
          declara que tem autorização dessas pessoas ou outro motivo legítimo para registrar esses dados. Se a pessoa cadastrada tiver conta e
          aceitar o compartilhamento, ela passa a ver, apenas para leitura, os lançamentos feitos para ela. Ela pode desfazer o vínculo quando quiser.
        </p>
      </Secao>

      <Secao n={6} titulo="Suas responsabilidades e as nossas">
        <Lista itens={[
          'As informações lançadas são de sua responsabilidade. Confira valores, datas e parcelas antes de tomar decisões com base nelas.',
          'Fazemos o possível para manter o serviço disponível, seguro e com cópias de segurança diárias, mas ele é oferecido como está e pode passar por interrupções para manutenção ou por falhas fora do nosso controle.',
          'Não nos responsabilizamos por decisões financeiras tomadas com base nos números do aplicativo, nem por perdas causadas por uso indevido da sua senha.',
        ]}/>
      </Secao>

      <Secao n={7} titulo="Planos e preços">
        <p>
          Hoje o GlamFinanças é gratuito. No futuro poderemos oferecer planos pagos, por exemplo em forma de assinatura, e mudar quais recursos
          ficam disponíveis no plano gratuito. Antes de qualquer cobrança, você será avisado com pelo menos 30 dias de antecedência, com o preço
          e as condições. Nenhum valor será cobrado sem que você contrate o plano de forma expressa, e você poderá continuar usando o que estiver
          disponível no plano gratuito ou encerrar a conta.
        </p>
      </Secao>

      <Secao n={8} titulo="Propriedade intelectual">
        <p>
          A marca GlamFinanças, o código, o layout e os textos do serviço pertencem a {legal.responsavel}. Os dados que você lança continuam
          sendo seus.
        </p>
      </Secao>

      <Secao n={9} titulo="Encerramento da conta">
        <p>
          Você pode pedir o encerramento da sua conta e a exclusão dos seus dados a qualquer momento pelo e-mail {email}. Podemos suspender ou
          encerrar contas que violem estes Termos, avisando o titular sempre que possível. O que acontece com os dados depois do encerramento
          está descrito na Política de Privacidade.
        </p>
      </Secao>

      <Secao n={10} titulo="Mudanças nestes Termos">
        <p>
          Estes Termos podem ser atualizados. Quando a mudança for relevante, avisaremos pelo próprio aplicativo ou por e-mail antes de ela valer,
          e poderemos pedir um novo aceite. A versão e a data da última atualização ficam no topo desta página.
        </p>
      </Secao>

      <Secao n={11} titulo="Lei aplicável e contato">
        <p>
          Estes Termos seguem as leis brasileiras, incluindo o Código de Defesa do Consumidor e a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
          Fica eleito o foro do domicílio do usuário. Dúvidas, sugestões e reclamações: {email}.
        </p>
      </Secao>
    </Documento>
  );
}
