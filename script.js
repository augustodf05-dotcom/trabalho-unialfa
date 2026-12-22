const $ = (seletor) => document.querySelector(seletor);
let grafico;

// Busca JSON e trata respostas com erro ou demora excessiva
async function buscarJSON(url) {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return resposta.json();
}

// Loading e tratamento de erro comuns a todos os cards
const pedidos = {};
async function carregar(alvo, tarefa) {
  const elemento = $(alvo);
  const pedido = (pedidos[alvo] = (pedidos[alvo] || 0) + 1);
  elemento.innerHTML = '<p class="loading">Carregando...</p>';
  try {
    const mostrar = await tarefa();
    if (pedido === pedidos[alvo]) mostrar(elemento); // ignora resposta antiga
  } catch (erro) {
    console.error(erro);
    if (pedido !== pedidos[alvo]) return;
    const aviso = document.createElement('p');
    aviso.className = 'erro';
    aviso.textContent = erro.amigavel
      ? erro.message
      : 'Não foi possível carregar. Verifique sua conexão e tente novamente.';
    elemento.replaceChildren(aviso);
  }
}

// 1. Open-Meteo
function carregarClima() {
  const cidade = $('#cidade').value.trim();
  carregar('#clima', async () => {
    const geo = await buscarJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=1&language=pt`);
    if (!geo.results) {
      throw Object.assign(new Error('Cidade não encontrada. Confira o nome.'), { amigavel: true });
    }
    const local = geo.results[0];
    const { current: c } = await buscarJSON(`https://api.open-meteo.com/v1/forecast?latitude=${local.latitude}&longitude=${local.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto`);
    return (el) => {
      el.innerHTML = `<p class="numero">${Math.round(c.temperature_2m)} °C</p>
        <p class="local"></p>
        <p>Umidade: ${c.relative_humidity_2m}%. Vento: ${c.wind_speed_10m} km/h.</p>`;
      el.querySelector('.local').textContent = [local.name, local.admin1, local.country].filter(Boolean).join(', ');
    };
  });
}

// 2. AwesomeAPI + Chart.js
function carregarCotacao() {
  const moeda = $('#moeda').value;
  grafico?.destroy();
  grafico = null;
  carregar('#cotacao', async () => {
    const dados = await buscarJSON(`https://economia.awesomeapi.com.br/json/daily/${moeda}-BRL/15`);
    const historico = [...dados].reverse();
    const valores = historico.map((d) => Number(d.bid));
    const atual = valores.at(-1);
    return (el) => {
      el.innerHTML = `<p class="numero">${atual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
        <p>Histórico recente (até 15 registros)</p>`;
      if (!window.Chart) return;
      grafico = new Chart($('#grafico'), {
        type: 'line',
        data: {
          labels: historico.map((d) => new Date(d.timestamp * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })),
          datasets: [{ data: valores, borderColor: '#5578f0', tension: 0.3 }]
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { display: false } }
        }
      });
    };
  });
}

// 3. BrasilAPI
function carregarFeriados() {
  carregar('#feriados', async () => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const listas = await Promise.all([ano, ano + 1].map((a) => buscarJSON(`https://brasilapi.com.br/api/feriados/v1/${a}`)));
    hoje.setHours(0, 0, 0, 0);
    const proximos = listas.flat()
      .filter((f) => new Date(`${f.date}T00:00`) >= hoje)
      .slice(0, 5);
    return (el) => {
      el.innerHTML = '<ul>' + proximos.map((f) =>
        `<li><strong>${f.date.split('-').reverse().join('/')}</strong> ${f.name}</li>`).join('') + '</ul>';
    };
  });
}

// 4. Dog CEO
async function carregarCachorro() {
  carregar('#cachorro', async () => {
    const { message } = await buscarJSON('https://dog.ceo/api/breeds/image/random');
    return (el) => {
      el.innerHTML = `<img src="${message}" alt="Foto aleatória de um cachorro">`;
    };
  });
}

// 5. Advice Slip
function carregarConselho() {
  carregar('#conselho', async () => {
    const { slip } = await buscarJSON(`https://api.adviceslip.com/advice?t=${Date.now()}`);
    return (el) => {
      el.innerHTML = '<blockquote lang="en"></blockquote>';
      el.firstChild.textContent = slip.advice;
    };
  });
}

// Modo escuro salvo no localStorage
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $('#tema').textContent = tema === 'escuro' ? 'Modo claro' : 'Modo escuro';
}
$('#tema').addEventListener('click', () => {
  const novo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  localStorage.setItem('tema', novo);
  aplicarTema(novo);
});

$('#form-clima').addEventListener('submit', (evento) => {
  evento.preventDefault();
  carregarClima();
});
$('#moeda').addEventListener('change', carregarCotacao);
$('#novo-cachorro').addEventListener('click', carregarCachorro);
$('#novo-conselho').addEventListener('click', carregarConselho);

aplicarTema(localStorage.getItem('tema') || 'claro');
carregarClima();
carregarCotacao();
carregarFeriados();
carregarCachorro();
carregarConselho();
