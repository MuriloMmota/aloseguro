const form = document.getElementById('form-consulta');
const campo = document.getElementById('numero');
const botao = document.getElementById('botao-consultar');
const caixaErro = document.getElementById('erro-consulta');
const resultado = document.getElementById('resultado');

form.addEventListener('submit', evento => {
    evento.preventDefault();
    consultar(campo.value);
});

document.querySelectorAll('.exemplos button').forEach(b =>
    b.addEventListener('click', () => {
        campo.value = b.textContent;
        consultar(b.dataset.numero);
    }));

async function consultar(texto) {
    const digitos = (texto || '').replace(/\D/g, '');
    caixaErro.hidden = true;
    campo.removeAttribute('aria-invalid');
    if (!digitos) {
        campo.setAttribute('aria-invalid', 'true');
        mostrarErro(caixaErro, new Error('Digite um número de telefone.'));
        campo.focus();
        return;
    }

    botao.disabled = true;
    botao.textContent = 'Consultando...';
    try {
        const dados = await chamarApi('/numeros/' + digitos);
        exibir(dados);
    } catch (erro) {
        resultado.hidden = true;
        campo.setAttribute('aria-invalid', 'true');
        mostrarErro(caixaErro, erro);
    } finally {
        botao.disabled = false;
        botao.textContent = 'Consultar';
    }
}

// Status do número mostrado no topo do painel (conversa com o nível de risco)
const STATUS_NUMERO = {
    ALTO: 'Golpe provável',
    ATENCAO: 'Suspeito',
    BAIXO: 'Poucos indícios',
    SEM_REGISTROS: 'Sem registros',
    CENTRAL_OFICIAL: 'Número oficial · pode ser clonado'
};

// "O que fazer agora", de acordo com o nível
const ACOES = {
    ALTO: ['Desligue a ligação agora.',
        'Não informe senha, token, código do SMS ou dados do cartão.',
        'Não faça Pix, transferência e não instale nenhum aplicativo.',
        'Ligue você para o banco, pelo número do verso do cartão.',
        'Denuncie o número para alertar outras pessoas.'],
    ATENCAO: ['Não passe nenhum dado pessoal ou bancário.',
        'Se pedirem senha, código ou Pix, desligue na hora.',
        'Na dúvida, desligue e ligue você para o número do cartão.',
        'Se for golpe, denuncie o número.'],
    CENTRAL_OFICIAL: ['O número é do banco, mas pode ter sido clonado (spoofing).',
        'O banco nunca pede senha, código ou Pix por telefone.',
        'Desligue e ligue você para o número do verso do cartão.'],
    BAIXO: ['Poucos indícios de golpe, mas continue atento.',
        'Banco nunca pede senha, código ou Pix por telefone.',
        'Se algo parecer estranho, desligue e denuncie.'],
    SEM_REGISTROS: ['Ninguém denunciou este número ainda.',
        'Isso não garante que seja seguro: golpistas trocam de número.',
        'Se pedirem senha, código ou Pix, desligue e denuncie.']
};

// ícone "desligar" (telefone na horizontal, padrão dos celulares)
const ICONE_TELEFONE = `<svg viewBox="0 0 24 24" width="72" height="72" focusable="false"><path fill="currentColor" d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"/></svg>`;
const ICONE_AVISO = `<svg viewBox="0 0 64 64" width="56" height="56" focusable="false"><path fill="currentColor" d="M32 6 2 58h60L32 6zm0 14 2.2 22h-4.4L32 20zm0 28a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z"/></svg>`;
const ICONE_ESCUDO = `<svg viewBox="0 0 64 64" width="56" height="56" focusable="false"><path fill="currentColor" d="M32 4 8 13v17c0 15 10 26 24 30 14-4 24-15 24-30V13L32 4zm-2 38h4v4h-4v-4zm0-24h4v18h-4V18z"/></svg>`;

function exibir(d) {
    resultado.className = 'painel nivel-' + d.nivel;
    campo.value = d.numeroFormatado;

    document.getElementById('r-numero').textContent = d.numeroFormatado;
    document.getElementById('r-tipo').textContent = d.tipoLinhaDescricao + (d.bancoOficial ? ' · ' + d.bancoOficial : '');
    document.getElementById('r-selo').innerHTML =
        `<span aria-hidden="true">${ICONES_NIVEL[d.nivel] || ''}</span>${escapar(STATUS_NUMERO[d.nivel] || d.nivel)}`;
    document.getElementById('r-quando').textContent = 'Consultado agora · ' + (NOMES_NIVEL[d.nivel] || d.nivel);
    document.getElementById('r-mensagem').textContent = d.mensagem;

    // medidor (gauge): para central oficial o importante é o alerta, não a nota
    document.getElementById('r-placar').classList.toggle('apagado', d.nivel === 'CENTRAL_OFICIAL');
    document.getElementById('r-score').textContent = d.nivel === 'CENTRAL_OFICIAL' ? '—' : d.score;
    const medidor = document.getElementById('r-medidor');
    medidor.setAttribute('aria-valuenow', d.score);
    medidor.setAttribute('aria-valuetext', `Score de risco ${d.score} de 100, ${NOMES_NIVEL[d.nivel] || d.nivel}`);
    const arco = document.getElementById('r-arco');
    arco.style.strokeDasharray = '0 100';
    requestAnimationFrame(() => requestAnimationFrame(() => {
        arco.style.strokeDasharray = `${d.nivel === 'CENTRAL_OFICIAL' ? 0 : d.score} 100`;
    }));
    posicionarMarca('r-marca30', 30);
    posicionarMarca('r-marca60', 60);

    const nomesConfianca = { BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta' };
    document.getElementById('r-confianca').textContent = d.totalDenuncias > 0 ? (nomesConfianca[d.confianca] || d.confianca) : '—';
    document.getElementById('r-confianca-sub').textContent = d.totalDenuncias > 0
        ? `baseada em ${d.totalDenuncias} ${d.totalDenuncias === 1 ? 'denúncia' : 'denúncias'}`
        : 'sem denúncias para analisar';
    document.getElementById('r-total').textContent = d.totalDenuncias;
    document.getElementById('r-30d').textContent = d.denunciasUltimos30Dias;
    document.getElementById('r-pessoas').textContent = d.pessoasQueDenunciaram;

    // gráfico de barras dos 6 fatores
    document.getElementById('r-fatores').innerHTML = d.fatores.map(f => `
        <li class="${f.pontos === 0 ? 'zerado' : ''}">
            <div class="barra-cab"><span class="nome">${escapar(f.nome)}</span>
                <span class="valor">+${f.pontos} <small>de ${f.maximo}</small></span></div>
            <div class="barra" aria-hidden="true"><div class="preenchido" style="width:${Math.round(100 * f.pontos / f.maximo)}%"></div></div>
            <span class="explicacao">${escapar(f.explicacao)}</span>
        </li>`).join('');

    document.getElementById('r-acoes').innerHTML = (ACOES[d.nivel] || []).map(a => `<li>${escapar(a)}</li>`).join('');

    // gráfico de barras dos tópicos (quantas vezes cada um apareceu)
    const maior = Math.max(1, ...d.topicos.map(t => t.quantidade));
    document.getElementById('r-topicos').innerHTML = d.topicos.length
        ? d.topicos.map(t => `
            <li class="${t.gravidade >= 1 ? 'grave' : ''}">
                <div class="barra-cab"><span class="nome">${escapar(t.descricao)}</span>
                    <span class="valor">${t.quantidade} <small>${t.quantidade === 1 ? 'relato' : 'relatos'}</small></span></div>
                <div class="barra" aria-hidden="true"><div class="preenchido" style="width:${Math.round(100 * t.quantidade / maior)}%"></div></div>
            </li>`).join('')
        : '<li class="ajuda">Nenhum relato ainda.</li>';

    document.getElementById('r-relatos').innerHTML = d.relatosRecentes.length
        ? d.relatosRecentes.map(r => `
            <li>
                <span class="quando">${escapar(tempoRelativo(r.registradoEm))}</span>
                <blockquote>"${escapar(r.descricao)}"</blockquote>
                <div class="meta">${escapar(r.tags.join(' · '))}</div>
            </li>`).join('')
        : '<li class="ajuda">Nenhum relato escrito para este número.</li>';

    document.getElementById('r-denunciar').href = 'denunciar.html?numero=' + d.numero;
    document.getElementById('alerta-denunciar').href = 'denunciar.html?numero=' + d.numero;

    // faixa fixa do modo crise no topo do painel
    const faixa = document.getElementById('r-faixa');
    faixa.hidden = d.nivel !== 'ALTO';
    faixa.innerHTML = d.nivel === 'ALTO'
        ? '<span aria-hidden="true">⚠</span> Alto risco de golpe: <strong>não continue esta ligação.</strong>' : '';
    document.body.classList.toggle('modo-crise', d.nivel === 'ALTO');

    resultado.hidden = false;
    if (!abrirAlerta(d)) {
        resultado.focus({ preventScroll: true });
        resultado.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

/** Coloca um tracinho no medidor na posição de uma faixa (30 = atenção, 60 = alto). */
function posicionarMarca(id, valor) {
    const angulo = Math.PI * (1 - valor / 100);
    const ponto = r => [100 + r * Math.cos(angulo), 100 - r * Math.sin(angulo)];
    const [x1, y1] = ponto(72);
    const [x2, y2] = ponto(96);
    const linha = document.getElementById(id);
    linha.setAttribute('x1', x1.toFixed(1)); linha.setAttribute('y1', y1.toFixed(1));
    linha.setAttribute('x2', x2.toFixed(1)); linha.setAttribute('y2', y2.toFixed(1));
}

/**
 * Alto risco: modo crise em tela cheia, mandando desligar.
 * Atenção e central oficial: aviso no meio da tela, sem o tom de urgência.
 * Devolve true se abriu algum alerta.
 */
function abrirAlerta(d) {
    const alerta = document.getElementById('alerta');
    const config = {
        ALTO: {
            classe: 'crise', icone: ICONE_TELEFONE, chamada: 'Alerta de golpe',
            titulo: 'Desligue esta ligação agora',
            texto: `Este número tem score ${d.score}/100 e foi denunciado por ${d.pessoasQueDenunciaram} `
                + `${d.pessoasQueDenunciaram === 1 ? 'pessoa' : 'pessoas'}. É muito provável que seja golpe.`,
            passos: ['Não passe senha, token nem código do SMS', 'Não faça Pix nem transferência',
                'Ligue você para o número do verso do cartão'],
            ok: 'Já desliguei: ver a análise completa'
        },
        ATENCAO: {
            classe: 'medio', icone: ICONE_AVISO, chamada: 'Atenção',
            titulo: 'Cuidado com esta ligação',
            texto: `Este número tem sinais de golpe (score ${d.score}/100). Não passe nenhum dado até ter certeza de quem está ligando.`,
            passos: ['Se pedirem senha, código ou Pix, desligue', 'Na dúvida, ligue você para o número do cartão'],
            ok: 'Entendi: ver os detalhes'
        },
        CENTRAL_OFICIAL: {
            classe: 'oficial', icone: ICONE_ESCUDO, chamada: 'Número oficial',
            titulo: `É o número ${d.bancoOficial ? 'do ' + d.bancoOficial : 'de um banco'}, mas cuidado`,
            texto: 'Golpistas conseguem fazer aparecer o número verdadeiro do banco na sua tela (spoofing).',
            passos: ['O banco nunca pede senha, código ou Pix por telefone', 'Desligue e ligue você para o número do cartão'],
            ok: 'Entendi: ver os detalhes'
        }
    }[d.nivel];
    if (!config || typeof alerta.showModal !== 'function') return false;

    alerta.className = 'alerta ' + config.classe;
    alerta.setAttribute('role', 'alertdialog');
    document.getElementById('alerta-icone').innerHTML = config.icone;
    document.getElementById('alerta-chamada').textContent = config.chamada;
    document.getElementById('alerta-titulo').textContent = config.titulo;
    document.getElementById('alerta-texto').textContent = config.texto;
    document.getElementById('alerta-passos').innerHTML = config.passos.map(p => `<li>${escapar(p)}</li>`).join('');
    const ok = document.getElementById('alerta-ok');
    ok.textContent = config.ok;

    if (d.nivel === 'ALTO' && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
        try { navigator.vibrate([300, 120, 300, 120, 300]); } catch (e) { /* sem vibração */ }
    }
    alerta.showModal();
    ok.focus();
    return true;
}

document.getElementById('alerta-ok').addEventListener('click', () => document.getElementById('alerta').close());
document.getElementById('alerta-fechar').addEventListener('click', () => document.getElementById('alerta').close());
// clicar fora do aviso (no fundo escuro) também fecha
document.getElementById('alerta').addEventListener('click', evento => {
    if (evento.target.id === 'alerta' && !evento.target.classList.contains('crise')) evento.target.close();
});
document.getElementById('alerta').addEventListener('close', () => {
    resultado.focus({ preventScroll: true });
    resultado.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.getElementById('r-nova').addEventListener('click', () => {
    resultado.hidden = true;
    document.body.classList.remove('modo-crise');
    campo.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    campo.focus();
});

async function carregarNumeros() {
    try {
        const s = await chamarApi('/status');
        const fmt = n => n.toLocaleString('pt-BR');
        document.getElementById('numeros-hero').innerHTML = `
            <div><strong>${fmt(s.numerosCadastrados)}</strong><span>números analisados</span></div>
            <div><strong>${fmt(s.denunciasRegistradas)}</strong><span>denúncias registradas</span></div>
            <div><strong>${s.iaAtiva ? 'IA ativa' : 'Regras'}</strong><span>classificação dos relatos</span></div>`;
    } catch (e) { /* o contador é só informativo */ }
}

carregarNumeros();

// Links internos (ranking, minhas denúncias) podem abrir a página já com um número:
// index.html?numero=11900000001. O parâmetro é apagado da barra de endereço na hora,
// para que recarregar a página ou abrir o site de novo NÃO consulte nada sozinho.
const inicial = parametro('numero');
if (inicial) {
    history.replaceState(null, '', location.pathname);
    campo.value = inicial;
    consultar(inicial);
}
