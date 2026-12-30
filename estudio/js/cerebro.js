/* Regras de escrita e de estratégia. O texto completo de cada cliente fica no pacote do Estúdio, guardado no banco com login.
   Aqui fica só o básico, para a tela funcionar antes do pacote. */
(function () {
  const e = (nome, sub, pede) => ({ nome, sub, pede, s: "Responda com clareza, sem inventar dado, número ou depoimento." });
  const C = {
    escrita: "Escreva como uma pessoa falando com outra, com frases completas e cenas concretas. Não invente dado, número, caso ou depoimento.",
    gancho: "A primeira frase dá à pessoa certa um motivo específico para parar.", revisor: "Revise clareza, naturalidade e precisão. Devolva o conteúdo inteiro no mesmo formato JSON.", video: "ROTEIRO DE REELS: só a pessoa falando para a câmera, um raciocínio único do começo ao fim.",
    cliente: {}, estrategia: { pautas: Object.assign(e("Pautas da semana", "Uma ideia para cada dia da grade", "Algum assunto que precisa entrar?"), { s: 'Crie uma pauta para cada espaço da grade. Devolva {"pautas":[{"dia":1,"format":"reels","titulo":"nome curto","gancho":"primeira frase pronta","motivo":"por que prende"}]}' }), oferta: e("Oferta e página de venda", "Diagnóstico, títulos e copy", "Qual produto, para quem, preço e provas") }
  };
  C.voz = (p) => C.cliente[KIT.key(p)] || "Cliente novo. Use a essência cadastrada, fale na primeira pessoa do profissional e respeite as regras do conselho de classe dele.";
  window.CER = C;
})();
