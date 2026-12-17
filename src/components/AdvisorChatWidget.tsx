import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, User, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useStore } from '../store/useStore';
import { 
  ABECMED_PRODUCTS, 
  formatAbecmedStandardOutput, 
  ABECMED_COMPANY_INFO, 
  ABECMED_PRICING_TABLE, 
  ABECMED_PRESCRIPTION_RULES,
  ABRACE_PRODUCTS,
  formatAbraceStandardOutput,
  ABRACE_COMPANY_INFO,
  SOUCANNABIS_PRODUCTS,
  formatSouCannabisStandardOutput,
  SOUCANNABIS_COMPANY_INFO,
  PANGAIA_PRODUCTS,
  formatPangaiaStandardOutput,
  PANGAIA_COMPANY_INFO
} from '../data/cbdGuide';

type Message = {
  id: number;
  text: string;
  sender: 'advisor' | 'user';
  time: string;
  options?: string[];
  link?: { url: string; text: string };
};

export function AdvisorChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const { userName } = useStore();
  
  const [messages, setMessages] = useState<Message[]>([
    { 
      id: 1, 
      text: "Olá! 👋 Sou a Mariana, sua especialista aqui na Mecura. Como posso te ajudar hoje com seu tratamento ou dúvidas sobre nossos serviços?", 
      sender: 'advisor', 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      options: [
        "Quem somos nós?",
        "Quais doenças são tratadas?",
        "Como funciona a compra e envio?",
        "Da onde vêm os medicamentos?",
        "Como cultivar e produzir em casa?",
        "É legalizado no Brasil?",
        "Valores e Custos",
        "Problemas no pagamento",
        "Falar com suporte humano"
      ]
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Show tooltip after 3 seconds if not open
    const timer = setTimeout(() => {
      if (!isOpen) setShowTooltip(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isTyping]);

  const requestHumanSupport = async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        await addDoc(collection(db, 'support_requests'), {
          userId: user.uid,
          userName: userName || user.displayName || 'Paciente',
          email: user.email,
          createdAt: serverTimestamp(),
          status: 'pending'
        });
      }
    } catch (error) {
      console.error("Erro ao solicitar suporte:", error);
    }
  };

  const handleUserMessage = (text: string) => {
    if (!text.trim()) return;

    const newMsg: Message = {
      id: Date.now(),
      text,
      sender: 'user',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    
    setMessages(prev => {
      const updated = [...prev];
      // Hide options from the previous message once user replies
      if (updated.length > 0 && updated[updated.length - 1].sender === 'advisor') {
        const lastAdvisor = { ...updated[updated.length - 1] };
        delete lastAdvisor.options;
        updated[updated.length - 1] = lastAdvisor;
      }
      return [...updated, newMsg];
    });

    setInputValue('');
    setIsTyping(true);

    // Simulate Bot response based on keywords or exact match
    setTimeout(() => {
      let botResponse: Message = {
        id: Date.now() + 1,
        text: "",
        sender: 'advisor',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        options: ["Falar com um assessor agora", "Voltar ao início"]
      };

      const lowerText = text.toLowerCase();

      const startOptions = [
        "Quem somos nós?",
        "Medicamentos Importados (Pangaia)",
        "Medicamentos Nacionais (SouCannabis)",
        "Medicamentos Nacionais (ABRACE)",
        "Medicamentos Nacionais (ABECMED)",
        "Quais doenças são tratadas?",
        "Como funciona a compra e envio?",
        "Da onde vêm os medicamentos?",
        "Como cultivar e produzir em casa?",
        "É legalizado no Brasil?",
        "Valores e Custos",
        "Problemas no pagamento",
        "Falar com suporte humano"
      ];

      // Dúvidas sobre Pangaia Biopharmaceuticals
      if (lowerText.includes("pangaia") || lowerText.includes("maná") || lowerText.includes("mana") || lowerText.includes("táio") || lowerText.includes("taio") || text === "Medicamentos Importados (Pangaia)") {
        const matchedProd = PANGAIA_PRODUCTS.find(p => {
          const pNameLower = p.name.toLowerCase();
          if (lowerText.includes("5%") && pNameLower.includes("5%")) return true;
          if (lowerText.includes("10%") && pNameLower.includes("10%")) return true;
          if (lowerText.includes("20%") && pNameLower.includes("20%")) return true;
          if ((lowerText.includes("delta-8") || lowerText.includes("delta 8")) && pNameLower.includes("delta-8")) return true;
          if ((lowerText.includes("isolate") || lowerText.includes("isolado")) && pNameLower.includes("isolate")) return true;
          if ((lowerText.includes("maná") || lowerText.includes("mana")) && pNameLower.includes("maná")) return true;
          if ((lowerText.includes("táio") || lowerText.includes("taio")) && pNameLower.includes("táio")) return true;
          if ((lowerText.includes("softgel") || lowerText.includes("cápsula") || lowerText.includes("capsula")) && pNameLower.includes("soft gel")) {
            if (lowerText.includes("750") && pNameLower.includes("750")) return true;
            if (lowerText.includes("1500") && pNameLower.includes("1500")) return true;
            return true;
          }
          if (lowerText.includes("goma") || lowerText.includes("gummies")) {
            if (lowerText.includes("16") && pNameLower.includes("16")) return true;
            if (lowerText.includes("28") && pNameLower.includes("28")) return true;
            if (lowerText.includes("delta") && pNameLower.includes("delta-8")) return true;
            return true;
          }
          if (lowerText.includes("cooling") || lowerText.includes("salve")) return pNameLower.includes("cooling");
          if (lowerText.includes("relief") || lowerText.includes("cream")) return pNameLower.includes("relief");
          if (lowerText.includes("live rosin") || lowerText.includes("rosin")) return pNameLower.includes("rosin");
          if (lowerText.includes("diamond") || lowerText.includes("sauce")) return pNameLower.includes("diamond");
          if (lowerText.includes("bubble hash") || lowerText.includes("hash")) return pNameLower.includes("bubble");
          if (lowerText.includes("flor") || lowerText.includes("flores")) return pNameLower.includes("flores");
          return false;
        });

        if (matchedProd) {
          botResponse.text = `📋 **Catálogo Oficial Pangaia Biopharmaceuticals — Ficha Técnica cGMP:**\n\n${formatPangaiaStandardOutput(matchedProd)}`;
          botResponse.options = ["Ver outros produtos Pangaia", "Medicamentos Nacionais (SouCannabis)", "Medicamentos Nacionais (ABRACE)", "Voltar ao início"];
        } else {
          botResponse.text = `🌐 **PANGAIA BIOPHARMACEUTICALS & HEALTH (IMPORTAÇÃO ANVISA RDC 660/2022)**\n\nA Pangaia possui mais de 20 anos de pesquisa e colaboração científica pioneira com o Prof. Raphael Mechoulam. Fabricação com certificação farmacêutica **cGMP**, laudos **COA por HPLC e espectrometria de massas** e conta-gotas graduado medicinal de **20 gotas por mL** (~0,05 mL por gota). Conta com a iniciativa **Anvisa Simples** em parceria com a CannaCare para importação rápida.\n\n💧 **1. LINHA PHARMA — ÓLEOS SUBLINGUAIS (30 mL em MCT Orgânico):**\n• Óleo 5% (1500 mg — 50 mg/mL): 2,5 mg CBD/gota | R$ 489,00 (Ansiedade, insônia inicial)\n• Óleo 10% (3000 mg — 100 mg/mL): 5,0 mg CBD/gota | R$ 879,00 (Mais Prescrito — Dores crônicas, TEA, fibromialgia)\n• Óleo 20% (6000 mg — 200 mg/mL): 10,0 mg CBD/gota | R$ 1.099,00 (Alta potência — Parkinson, epilepsia, espasticidade)\n• Óleo Delta-8 THC (2000 mg): ~3,3 mg canabinoides/gota | R$ 599,99 (Náuseas, estímulo de apetite e dor noturna)\n• Óleo CBD Isolate (3000 mg — 0% THC): 5,0 mg CBD/gota | R$ 790,00 (Atletas WADA, policiais e pilotos)\n\n🌿 **2. LINHA PANGAIA AMAZÔNIA (Bioativos Indígenas Sustentáveis):**\n• Óleo Maná 3000 mg (CBD 100 mg/mL + Óleo virgem de Copaíba com Beta-Cariofileno agonista CB2): R$ 440,00\n• Pomada Táio 3375 mg (100g — Andiroba, Arnica, Copaíba & CBD Full Spectrum): R$ 440,00\n\n💊 **3. LINHA CÁPSULAS SOFTGEL (Liberação Estável sem Sabor):**\n• Softgel 750 mg (30 cápsulas de 25 mg CBD): R$ 349,99\n• Softgel 1500 mg (30 cápsulas de 50 mg CBD): R$ 599,00\n\n🍬 **4. LINHA GOMAS / GUMMIES TERAPÊUTICAS:**\n• Gummies Grape Full Spectrum: 16 unids (R$ 199,90) e 28 unids (R$ 247,90) de 25 mg CBD cada\n• Gummies Vegan Delta-8: 16 unids (R$ 259,00) e 28 unids (R$ 389,00) de 25 mg Delta-8 cada\n\n🧴 **5. LINHA TÓPICA & CREMES:**\n• Cooling Salve 500 mg (60g — Cânfora e Mentol crioterápico): R$ 199,90\n• CBD Relief Cream 3000 mg (100 mL — Alta permeação pump airless): R$ 599,00\n\n⚗️ **6. LINHA CONCENTRADOS ELITE (Solventless):**\n• Live Rosin THC-A 1g (70-80% — Resgate analgésico < 2 min): R$ 200,00\n• Diamond Sauce CBD 10g (85% CBD em terpenos vivos): R$ 649,00\n• Bubble Hash CBD 10g (Ice-o-Lator mecânico 55% CBD): R$ 999,00\n\n🌱 **7. LINHA FLOR MEDICINAL SELECIONADA:**\n• Flores CBD High Organics 5g (14% CBD, <0,2% THC): R$ 280,00\n• Flores Balanced 1:1 Organics 5g (~8% CBD / ~8% THC): R$ 320,00\n\n*Nota: Medicamentos importados com prescrição médica emitidos na Guia 2 da receita (Anvisa RDC 660).*`;
          botResponse.options = ["Óleo Pangaia 10% (3000mg)", "Óleo Pangaia 20% (6000mg)", "Óleo Maná Copaíba", "Pomada Táio 3375mg", "Gummies Grape Pangaia", "Live Rosin THC-A", "Voltar ao início"];
        }
      } else // Dúvidas sobre SouCannabis
      if (lowerText.includes("soucannabis") || lowerText.includes("sou cannabis") || text === "Medicamentos Nacionais (SouCannabis)") {
        const matchedProd = SOUCANNABIS_PRODUCTS.find(p => {
          const pNameLower = p.name.toLowerCase();
          if (lowerText.includes("azul") && pNameLower.includes("azul")) return true;
          if ((lowerText.includes("lilás") || lowerText.includes("lilas")) && pNameLower.includes("lilás")) return true;
          if (lowerText.includes("rosa") && pNameLower.includes("rosa")) return true;
          if (lowerText.includes("laranja") && pNameLower.includes("laranja")) return true;
          if (lowerText.includes("branco") && pNameLower.includes("branco")) return true;
          if (lowerText.includes("nasal") && pNameLower.includes("nasal")) return true;
          if ((lowerText.includes("íntimo") || lowerText.includes("intimo") || lowerText.includes("lubrificante")) && pNameLower.includes("lubrificante")) return true;
          if (lowerText.includes("pomada") && pNameLower.includes("pomada")) return true;
          if ((lowerText.includes("supositório") || lowerText.includes("supositorio")) && pNameLower.includes("supositório")) return true;
          if ((lowerText.includes("extrato") || lowerText.includes("resina") || lowerText.includes("pasta")) && pNameLower.includes("extrato")) return true;
          return false;
        });

        if (matchedProd) {
          botResponse.text = `📋 **Catálogo Oficial SouCannabis — Ficha Técnica HPLC:**\n\n${formatSouCannabisStandardOutput(matchedProd)}`;
          botResponse.options = ["Ver outros produtos SouCannabis", "Medicamentos Nacionais (ABRACE)", "Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
        } else {
          botResponse.text = `🌱 **SOUCANNABIS — ASSOCIAÇÃO BRASILEIRA (CATÁLOGO OFICIAL 2026)**\n\nA SouCannabis padroniza suas formulações com **HPLC (Cromatografia Líquida)** e parcerias universitárias. Seus óleos são veiculados em **óleo MCT puro** (sabor suave e alta absorção) com **calibração de ~26 gotas por mL** e referência de 60% de canabinoides no extrato.\n\n🔵 **1. ÓLEO AZUL (Predominância de THC 5:1):**\n• Concentrações: 2%, 3%, 6%, 10%, 15% e 20% (10 mL e 30 mL)\n• Por gota (2% a 20%): de 0,385 mg a 3,850 mg THC\n• Valores: 10 mL de R$ 120 a R$ 480 | 30 mL de R$ 240 a R$ 955\n\n🟣 **2. ÓLEO LILÁS (Equilibrado 1:1 THC:CBD):**\n• Concentrações: 2%, 3%, 6%, 10%, 15% e 20% (10 mL e 30 mL)\n• Por gota (2% a 20%): de 0,231 mg a 2,310 mg de cada canabinoide\n• Valores: 10 mL de R$ 120 a R$ 480 | 30 mL de R$ 240 a R$ 955\n\n🌸 **3. ÓLEO ROSA (Predominância de CBD 5:1):**\n• Concentrações: 2%, 3%, 6%, 10%, 15% e 20% (10 mL e 30 mL)\n• Por gota (2% a 20%): de 0,385 mg a 3,850 mg CBD (+ THC 0,077 a 0,770 mg)\n• Valores: 10 mL de R$ 110 a R$ 440 | 30 mL de R$ 220 a R$ 880\n\n🟠 **4. ÓLEO LARANJA (Predomínio de CBD 1:10 THC nominal):**\n• Concentrações: 2%, 3%, 6%, 10%, 15% e 20% (10 mL e 30 mL)\n• Por gota (2% a 20%): de 0,424 mg a 4,235 mg CBD (+ traços de THC)\n• Valores: 10 mL de R$ 105 a R$ 385 | 30 mL de R$ 210 a R$ 770\n\n⚪ **5. ÓLEO BRANCO (Broad Spectrum 0% THC Declarado):**\n• Concentrações: 2%, 3%, 6%, 10%, 15% e 20% (10 mL e 30 mL)\n• 0 mg THC por gota declarado (de 0,462 mg a 4,620 mg CBD)\n• Valores: 10 mL de R$ 105 a R$ 385 | 30 mL de R$ 210 a R$ 770\n\n💨 **6. SPRAYS NASAIS (6% / 60 mg/mL):**\n• Azul THC 5:1 (10 mL R$ 200 | 30 mL R$ 395)\n• Laranja CBD 1:10 (10 mL R$ 165 | 30 mL R$ 325)\n\n💧 **7. LUBRIFICANTE ÍNTIMO (1:1 THC:CBD):**\n• 6% (10 mL R$ 200 | 30 mL R$ 395) e 10% (10 mL R$ 280 | 30 mL R$ 555)\n\n🧴 **8. POMADAS TÓPICAS (Dérmico / Articular):**\n• 6% (30g R$ 180 | 50g R$ 290) e 10% (30g R$ 260 | 50g R$ 420)\n\n💊 **9. SUPOSITÓRIOS TRANSMUCOSA PÉLVICA:**\n• 1:1 (30 mg R$ 250 | 50 mg R$ 360) e Azul 5:1 (30 mg R$ 250 | 50 mg R$ 360) com 10 un\n\n⚗️ **10. EXTRATOS CONCENTRADOS (Seringa Dosadora):**\n• 60% (2 mL R$ 320 | 5 mL R$ 680) e 80% (2 mL R$ 420 | 5 mL R$ 890)\n\n*Nota: Medicamentos de associação nacional emitidos exclusivamente na Guia 1 da receita.*`;
          botResponse.options = ["Óleo Azul (THC 5:1)", "Óleo Lilás (1:1)", "Óleo Rosa (CBD 5:1)", "Óleo Laranja (1:10)", "Óleo Branco (0% THC)", "Spray Nasal SouCannabis", "Lubrificante Íntimo SouCannabis", "Pomada SouCannabis", "Supositórios SouCannabis", "Extrato 60% SouCannabis", "Voltar ao início"];
        }
      } else // Dúvidas sobre ABRACE
      if (lowerText.includes("abrace") || text === "Medicamentos Nacionais (ABRACE)") {
        const matchedProd = ABRACE_PRODUCTS.find(p => {
          const pNameLower = p.name.toLowerCase();
          return lowerText.includes("laranja") && pNameLower.includes("laranja")
            || lowerText.includes("vermelho") && pNameLower.includes("vermelho")
            || (lowerText.includes("cinza") || lowerText.includes("prata")) && pNameLower.includes("cinza/prata")
            || lowerText.includes("preto") && pNameLower.includes("preto")
            || lowerText.includes("azul") && pNameLower.includes("azul")
            || lowerText.includes("roxo") && pNameLower.includes("roxo")
            || lowerText.includes("flor") && pNameLower.includes("flores")
            || lowerText.includes("goma") && pNameLower.includes("gomas")
            || lowerText.includes("pomada") && pNameLower.includes("pomada")
            || lowerText.includes("spray") && pNameLower.includes("spray");
        });

        if (matchedProd) {
          botResponse.text = `📋 **Catálogo Oficial ABRACE — Ficha do Produto:**\n\n${formatAbraceStandardOutput(matchedProd)}`;
          botResponse.options = ["Ver outros produtos ABRACE", "Medicamentos Nacionais (ABECMED)", "Falar com suporte humano", "Voltar ao início"];
        } else {
          botResponse.text = `🇧🇷 **BASE OFICIAL DE PRODUTOS — ABRACE (Associação Brasileira de Apoio Cannabis Esperança)**\n\nA ABRACE é uma das pioneiras no Brasil, oferecendo tratamentos padronizados sob supervisão médica:\n\n🟠 **1. ÓLEOS DE CBD (30 mL):**\n• **Laranja 20 mg/mL** (600 mg total) e **30 mg/mL** (900 mg total)\n• **Vermelho 100 mg/mL** (3.000 mg total — Alta Concentração)\n• **Cinza/Prata 200 mg/mL** (6.000 mg total — Ultra Concentração)\n\n⚫ **2. ÓLEO DE THC (30 mL):**\n• **Preto 30 mg/mL THC** (900 mg total — Noturno & Analgésico)\n\n🔵 **3. ÓLEOS COMBINADOS CBD + THC 1:1 (30 mL):**\n• **Azul 15+15 mg/mL** (450 mg CBD + 450 mg THC)\n• **Roxo 30+30 mg/mL** (900 mg CBD + 900 mg THC — Alta Densidade)\n\n🌿 **4. FLORES IN NATURA (10 g - Vaporização Medicinal):**\n• Ricas em CBD, Ricas em THC e Ricas em CBD+THC (10 g)\n\n🍬 **5. GOMAS DE CANNABINOIDES (30 un):**\n• Gomas de CBD 10mg, THC 10mg e CBD+THC 10mg\n\n🧴 **6. POMADAS E CREMES (100 g):**\n• Pomada Full Rica em CBD 30 mg/g e Pomada Full Rica em THC 20 mg/g\n\n💨 **7. SPRAY DE RESGATE (25 mL):**\n• Spray Resgate THC 5 mg/mL (Absorção transmucosa imediata)\n\n*Nota: Todos os medicamentos são nacionais de associação sem valor comercial informado ao público e emitidos na Guia 1 da receita.*`;
          botResponse.options = ["Óleo Laranja (ABRACE)", "Óleo Vermelho 100mg", "Óleo Preto (THC)", "Óleo Azul 1:1", "Flores ABRACE (10g)", "Gomas ABRACE", "Pomada ABRACE", "Spray Resgate THC", "Voltar ao início"];
        }
      } else if (lowerText.includes("quantas gotas") || lowerText.includes("quantas gota") || (lowerText.includes("gotas") && (lowerText.includes("tomar") || lowerText.includes("devo"))) || lowerText.includes("qual a dose") || lowerText.includes("minha dose")) {
        botResponse.text = "⚠️ **Orientação de Segurança e Dosagem:**\n\nO catálogo oficial da ABECMED **não especifica uma quantidade universal de gotas ou tomadas por dia** — a dosagem é obrigatoriamente individualizada e determinada pelo médico prescritor.\n\n• **Se você já possui receita médica:** O cálculo matemático segue a concentração do rótulo (ex: em um óleo de 50 mg/mL, cada 1 mL contém 50 mg do composto ativo). Contudo, a conversão exata em gotas depende da calibração do conta-gotas específico de cada frasco.\n• **Nunca inicie ou altere doses sem a prévia orientação do seu médico assistente.** Se tiver dúvidas sobre a sua posologia, recomendamos consultar seu prescritor habilitado ou nossa equipe de acolhimento.";
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Falar com suporte humano", "Voltar ao início"];
      } else if (lowerText.includes("abecmed") || lowerText.includes("abec") || text === "Medicamentos Nacionais (ABECMED)") {
        // Checar se o usuário pediu um produto específico da ABECMED
        const matchedProd = ABECMED_PRODUCTS.find(p => {
          const pNameLower = p.name.toLowerCase();
          return lowerText.includes("laranja") && pNameLower.includes("laranja")
            || lowerText.includes("azul") && pNameLower.includes("azul")
            || lowerText.includes("verde") && pNameLower.includes("verde")
            || lowerText.includes("vermelho") && pNameLower.includes("vermelho")
            || lowerText.includes("limão") && pNameLower.includes("limão")
            || lowerText.includes("lilás") && pNameLower.includes("lilás")
            || lowerText.includes("infloresc") && pNameLower.includes("inflorescência")
            || lowerText.includes("peneirado") && pNameLower.includes("peneirado")
            || (lowerText.includes("extração") || lowerText.includes("extrato")) && pNameLower.includes("extração");
        });

        if (matchedProd) {
          botResponse.text = `📋 **Catálogo Oficial ABECMED — Ficha do Produto:**\n\n${formatAbecmedStandardOutput(matchedProd)}`;
          botResponse.options = ["Ver outros produtos ABECMED", "Falar com suporte humano", "Voltar ao início"];
        } else {
          botResponse.text = `🇧🇷 **BASE OFICIAL DE PRODUTOS — ABECMED (Associação Nacional)**\n\nTodos os óleos da ABECMED são **Full Spectrum** (extração RSO em veículo MCT, frasco 30 mL), preservando canabinoides e terpenos naturais:\n\n🟠 **ÓLEOS FULL SPECTRUM (30 mL):**\n• **Linha Laranja (Rico em CBD):** 2% (20 mg/mL), 5% (50 mg/mL) e 10% (100 mg/mL)\n• **Linha Azul (CBD + THC):** 2% (20 mg/mL), 5% (50 mg/mL) e 10% (100 mg/mL)\n• **Linha Verde (Rico em THC):** 2% (20 mg/mL), 5% (50 mg/mL) e 10% (100 mg/mL)\n• **Linha Vermelha (Rico em CBG):** 5% (50 mg/mL) e 10% (100 mg/mL)\n• **Linha Limão (CBD + CBN):** 5% (50 mg/mL — Sono reparador)\n• **Linha Lilás (CBD + CBG):** 5% (50 mg/mL — Foco & Equilíbrio)\n\n🌿 **INFLORESCÊNCIAS IN NATURA (5g, 10g, 15g e 25g):**\n• Ricas em THC (15% a 30% THC) — R$ 35,00 a R$ 120,00/g\n• Ricas em CBD (8% a 18% CBD, THC < 0,3%) — R$ 35,00 a R$ 85,00/g\n• Cultivos: Indoor, Outdoor e Estufa\n\n⚗️ **EXTRAÇÕES SEM SOLVENTES (2g e 5g):**\n• Extração rica em THC (30% a 50%) e Extrato Peneirado Dry Sift — R$ 70,00 a R$ 380,00/g\n\n*Nota: Receitas aceitas com validade interna de até 6 meses. Valores dos óleos não informados no catálogo público.*`;
          botResponse.options = ["Óleo Laranja (CBD)", "Óleo Azul (CBD+THC)", "Óleo Verde (THC)", "Óleo Limão (Sono)", "Flores In Natura ABEC", "Extrações ABEC", "Voltar ao início"];
        }
      } else if (lowerText.includes("laranja") && (lowerText.includes("óleo") || lowerText.includes("oleo") || text === "Óleo Laranja (CBD)")) {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Laranja' && p.concentration?.includes('50 mg/mL')) || ABECMED_PRODUCTS[0];
        botResponse.text = `📋 **ABECMED — Linha Laranja (Rico em CBD):**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("azul") && (lowerText.includes("óleo") || lowerText.includes("oleo") || text === "Óleo Azul (CBD+THC)")) {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Azul' && p.concentration?.includes('50 mg/mL')) || ABECMED_PRODUCTS[3];
        botResponse.text = `📋 **ABECMED — Linha Azul (CBD + THC):**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("verde") && (lowerText.includes("óleo") || lowerText.includes("oleo") || text === "Óleo Verde (THC)")) {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Verde' && p.concentration?.includes('50 mg/mL')) || ABECMED_PRODUCTS[6];
        botResponse.text = `📋 **ABECMED — Linha Verde (Rico em THC):**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("limão") || lowerText.includes("limao") || text === "Óleo Limão (Sono)") {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Limão')!;
        botResponse.text = `📋 **ABECMED — Linha Limão (CBD + CBN — Sono):**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("flores in natura") || text === "Flores In Natura ABEC") {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Flores')!;
        botResponse.text = `📋 **ABECMED — Inflorescências In Natura:**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("extrações abec") || text === "Extrações ABEC") {
        const prod = ABECMED_PRODUCTS.find(p => p.colorLine === 'Extrações')!;
        botResponse.text = `📋 **ABECMED — Extrações Sem Solvente:**\n\n${formatAbecmedStandardOutput(prod)}`;
        botResponse.options = ["Medicamentos Nacionais (ABECMED)", "Voltar ao início"];
      } else if (lowerText.includes("funciona a compra") || text === "Como funciona a compra e envio?") {
        botResponse.text = "Tudo é feito dentro do nosso ecossistema. Após a receita, você escolhe o produto na nossa Farmácia, paga em Reais (Pix ou Cartão) e nós cuidamos de toda a logística internacional até a sua porta.";
      } else if (lowerText.includes("doenças") || text === "Quais doenças são tratadas?") {
        botResponse.text = "A Cannabis auxilia em mais de 50 condições, incluindo: Ansiedade, Insônia, Dor Crônica, Parkinson, Epilepsia, Autismo (TEA), TDAH e Fibromialgia. Nossos especialistas avaliam seu caso individualmente.";
      } else if (lowerText.includes("procedência") || lowerText.includes("da onde vêm") || lowerText.includes("onde vem") || text === "Da onde vêm os medicamentos?") {
        botResponse.text = "Trabalhamos apenas com laboratórios certificados (GMP) dos EUA, Uruguai e Colômbia. Todo lote possui certificado de análise (COA) garantindo pureza, concentração e ausência de metais pesados.";
      } else if (lowerText.includes("cultivar") || lowerText.includes("produzir") || text === "Como cultivar e produzir em casa?") {
        botResponse.text = "A plataforma não comercializa sementes nem garante decisões judiciais. Quando há indicação clínica na consulta médica, o paciente pode contratar separadamente laudos técnicos (como o Laudo Agronômico assinado por Engenheiro Agrônomo com ART) e buscar orientação jurídica independente.";
      } else if (lowerText.includes("como funciona")) {
        botResponse.text = "A jornada na Mecura é simples e sob medida:\n1) Selecione apenas os serviços individuais que precisa\n2) Passe em teleatendimento com o profissional habilitado\n3) Havendo indicação clínica, receba seus documentos digitais ICP-Brasil e orientações regulatórias!";
      } else if (lowerText.includes("pagamento") || text === "Problemas no pagamento") {
        botResponse.text = "Sinto muito que você esteja tendo problemas com o pagamento. Se o seu Pix não foi compensado ou se ocorreu algum erro na finalização, nossa equipe financeira pode verificar imediatamente para você. Deseja falar com nosso suporte?";
        botResponse.options = ["Falar com suporte humano", "Voltar ao início"];
      } else if (lowerText.includes("valor") || lowerText.includes("custo") || text === "Valores e Custos") {
        botResponse.text = "Agora cada serviço é individual — você seleciona só o que precisa:\n• Consulta Inicial + Receita Nacional/Importada + Laudo Inicial + Orientação ANVISA: R$ 49,90\n• Consulta + Receita Nac./Importada + Laudo Inicial e Evolutivo + ANVISA + Retorno: R$ 100,00\n• Laudo Psicomotor: R$ 120,00 avulso (ou + R$ 80,00 junto à Consulta de R$ 100,00 = R$ 180,00)\n• Psicólogo + Laudo de Acompanhamento: R$ 150,00\n• Laudo Agronômico (CREA): R$ 170,00\n• Farmacêutico (Acompanhamento Exclusivo): R$ 165,00\n• Laudo Técnico Quantitativo/Complementar (Farmacêutico): R$ 350,00";
      } else if (lowerText.includes("legal") || lowerText.includes("brasil") || text === "É legalizado no Brasil?") {
        botResponse.text = "O atendimento segue as normas da Telemedicina (CFM 2.314/2022), Telepsicologia (CFP 09/2024), CREA, CFF e as resoluções da ANVISA (RDC 327/2019 e RDC 660/2022), sempre condicionado à avaliação individual do profissional.";
      } else if (lowerText.includes("quem somos") || text === "Quem somos nós?") {
        botResponse.text = "O Instituto Mecura é uma plataforma de saúde integrativa, telemedicina, psicologia clínica e suporte técnico multidisciplinar, conectando pacientes a profissionais habilitados com total transparência e proteção de dados (LGPD).";
      } else if (lowerText.includes("assessor") || lowerText.includes("humano") || lowerText.includes("suporte") || text === "Falar com suporte humano") {
        botResponse.text = "Perfeito! A nossa equipe de assessores acabou de ser notificada no sistema. Eles vão te contatar o mais breve possível.\n\nSe preferir, você também pode chamar a gente diretamente no WhatsApp!";
        botResponse.link = { url: "https://wa.me/5566996280883", text: "Abrir WhatsApp" };
        delete botResponse.options; 
        requestHumanSupport();
      } else if (text === "Voltar ao início") {
        botResponse.text = "Certo! Sobre o que mais você quer saber?";
        botResponse.options = startOptions;
      } else {
        botResponse.text = "Entendi! O ideal é você falar direto com a nossa equipe de assessores, eles podem tirar todas as suas dúvidas mais específicas.";
      }

      setMessages(prev => [...prev, botResponse]);
      setIsTyping(false);
    }, 1500);
  };


  const handleSend = () => {
    handleUserMessage(inputValue);
  };

  return (
    <>
      {/* Floating Button & Tooltip */}
      <div className={`fixed bottom-6 right-6 z-50 flex items-end justify-end ${isOpen ? 'hidden' : 'flex'}`}>
        <AnimatePresence>
          {showTooltip && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              whileHover={{ y: -3, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 450, damping: 25 }}
              onClick={() => {
                setIsOpen(true);
                setShowTooltip(false);
              }}
              className="absolute bottom-16 right-0 mb-3 w-64 bg-[#161622]/95 backdrop-blur-md p-3.5 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8),0_0_25px_rgba(166,255,0,0.2)] border border-mecura-neon/40 cursor-pointer group hover:border-mecura-neon transition-all"
            >
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTooltip(false);
                }}
                className="absolute top-2.5 right-2.5 text-[#8A8A9E] hover:text-white transition-colors p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="flex gap-3 items-center">
                <div className="relative flex-shrink-0">
                  <div className="w-11 h-11 rounded-full bg-[#161622] border-2 border-mecura-neon overflow-hidden flex items-center justify-center shadow-[0_0_12px_rgba(166,255,0,0.3)]">
                    <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150&h=150" alt="Mariana" className="w-full h-full object-cover" />
                  </div>
                  <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-mecura-neon border-2 border-[#161622] shadow-[0_0_8px_#A6FF00]" />
                </div>
                <div>
                  <p className="text-[13px] text-white font-bold leading-tight pr-4 group-hover:text-mecura-neon transition-colors">Ficou com dúvida?</p>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 flex items-center gap-1">
                    Fale com a Mariana agora <span className="text-mecura-neon font-bold">→</span>
                  </p>
                </div>
              </div>
              <div className="absolute bottom-[-6px] right-5 w-3 h-3 bg-[#161622] border-b border-r border-mecura-neon/40 transform rotate-45"></div>
            </motion.div>
          )}
        </AnimatePresence>
        
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
          className="relative"
        >
          {/* Dual Concentric Sonar Waves */}
          <motion.div
            animate={{ scale: [1, 1.4, 1.75], opacity: [0.55, 0.2, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
            className="absolute -inset-2 rounded-full border-2 border-mecura-neon pointer-events-none"
          />
          <motion.div
            animate={{ scale: [1, 1.25, 1.5], opacity: [0.65, 0.25, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: 0.7, ease: "easeOut" }}
            className="absolute -inset-1 rounded-full border border-mecura-neon pointer-events-none"
          />

          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 450, damping: 20 }}
            onClick={() => {
              setIsOpen(true);
              setShowTooltip(false);
            }}
            className="w-14 h-14 bg-gradient-to-tr from-[#8AE600] via-[#A6FF00] to-[#C9FF5C] text-[#0A0A0F] rounded-full flex items-center justify-center shadow-[0_0_25px_rgba(166,255,0,0.5),0_10px_20px_rgba(0,0,0,0.5)] relative cursor-pointer group outline-none overflow-hidden"
          >
            {/* Shimmer sweep on hover */}
            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />
            
            <motion.div
              whileHover={{ rotate: [0, -12, 12, -6, 6, 0] }}
              transition={{ duration: 0.4 }}
              className="relative z-10 flex items-center justify-center"
            >
              <MessageCircle className="w-6 h-6 text-[#0A0A0F]" strokeWidth={2.4} />
            </motion.div>

            {/* Pulsing Live Notification Badge */}
            <span className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 z-20">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500 border-2 border-[#0A0A0F]"></span>
            </span>
          </motion.button>
        </motion.div>
      </div>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed bottom-6 right-6 z-50 flex items-start gap-2">
            <button 
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 bg-[#161622] rounded-full flex items-center justify-center shadow-md border border-[#262636] text-[#8A8A9E] hover:bg-[#262636] hover:text-white flex-shrink-0 mt-4 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.95 }}
              className="w-[300px] sm:w-[320px] bg-[#0A0A0F] rounded-[16px] shadow-[0_0_30px_rgba(166,255,0,0.15)] flex flex-col overflow-hidden border border-mecura-neon/20 h-[500px] max-h-[calc(100vh-6rem)] relative"
            >
              <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-mecura-neon/5 via-transparent to-transparent pointer-events-none"></div>

              {/* Header */}
              <div className="bg-[#161622]/80 backdrop-blur-md border-b border-[#262636] p-4 flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full border-2 border-mecura-neon overflow-hidden shadow-[0_0_15px_rgba(166,255,0,0.3)]">
                      <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150&h=150" alt="Mariana" className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-white font-bold text-sm tracking-wide flex items-center gap-2">
                      Mariana <span className="w-2 h-2 rounded-full bg-mecura-neon animate-pulse shadow-[0_0_8px_#A6FF00]"></span>
                    </h3>
                    <p className="text-[10px] text-mecura-neon/70 uppercase tracking-widest mt-0.5 font-semibold pt-0.5">Especialista Mecura</p>
                  </div>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 bg-transparent scroll-smooth relative z-10 z-[1] custom-scrollbar">
                {messages.map((msg, index) => (
                  <div key={`${msg.id || 'adv-msg'}-${index}`} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    {msg.sender === 'advisor' && (
                      <div className="flex items-center gap-1.5 ml-12 mb-1">
                         <span className="text-xs text-mecura-neon/70 font-medium tracking-wide">Mariana</span>
                      </div>
                    )}
                    <div className="flex items-end gap-2 max-w-[90%]">
                      {msg.sender === 'advisor' && (
                         <div className="w-9 h-9 rounded-full border-2 border-mecura-neon/50 overflow-hidden flex-shrink-0 mb-[14px] shadow-[0_0_10px_rgba(166,255,0,0.1)]">
                           <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150&h=150" alt="Mariana" className="w-full h-full object-cover" />
                         </div>
                      )}
                      <div className="flex flex-col w-full">
                        <div 
                          className={`px-4 py-3 text-[13px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                            msg.sender === 'user' 
                              ? 'bg-mecura-neon text-[#0A0A0F] rounded-[20px] rounded-br-[4px] shadow-[0_0_15px_rgba(166,255,0,0.2)] font-medium' 
                              : 'bg-[#161622] text-white rounded-[20px] rounded-bl-[4px] border border-[#262636]'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className={`text-[10px] text-[#8A8A9E] mt-1.5 ${msg.sender === 'user' ? 'text-right' : 'text-left ml-2'}`}>
                          {msg.time}
                        </span>
                      </div>
                    </div>

                    {msg.sender === 'advisor' && msg.options && index === messages.length - 1 && (
                      <div className="ml-10 flex flex-col gap-2 mt-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar pb-2">
                        {msg.options.map((opt, optIdx) => (
                          <button
                            key={`${opt}-${optIdx}`}
                            onClick={() => handleUserMessage(opt)}
                            disabled={isTyping}
                            className="w-full text-left px-3 py-2 bg-[#161622] border border-mecura-neon/30 text-mecura-neon text-[11px] font-bold rounded-xl shadow-sm hover:bg-mecura-neon/10 hover:border-mecura-neon hover:shadow-[0_0_10px_rgba(166,255,0,0.2)] transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none active:scale-95"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.sender === 'advisor' && msg.link && (
                      <div className="ml-10 mt-2">
                          <a href={msg.link.url} target="_blank" rel="noopener noreferrer" 
                             className="inline-flex items-center gap-1.5 px-4 py-2 bg-mecura-neon text-[#0A0A0F] text-[13px] font-bold rounded-[20px] shadow-[0_0_15px_rgba(166,255,0,0.3)] hover:bg-[#8FFF00] transition-colors">
                            {msg.link.text} <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                      </div>
                    )}
                  </div>
                ))}

                {isTyping && (
                  <div className="flex flex-col items-start mt-2">
                    <div className="flex items-center gap-1.5 ml-12 mb-1">
                      <span className="text-xs text-mecura-neon/70 font-medium tracking-wide">Mariana</span>
                    </div>
                    <div className="flex items-end gap-2 max-w-[90%]">
                      <div className="w-9 h-9 rounded-full border-2 border-mecura-neon/50 overflow-hidden flex-shrink-0 mb-[14px]">
                        <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150&h=150" alt="Mariana" className="w-full h-full object-cover" />
                      </div>
                      <div className="bg-[#161622] px-4 py-3 rounded-[20px] rounded-bl-[4px] border border-[#262636] shadow-sm">
                        <div className="flex gap-1.5 items-center h-4">
                          <motion.div animate={{ y: [0, -4, 0], backgroundColor: ['#262636', '#A6FF00', '#262636'] }} transition={{ repeat: Infinity, duration: 1, delay: 0 }} className="w-1.5 h-1.5 bg-[#262636] rounded-full" />
                          <motion.div animate={{ y: [0, -4, 0], backgroundColor: ['#262636', '#A6FF00', '#262636'] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-[#262636] rounded-full" />
                          <motion.div animate={{ y: [0, -4, 0], backgroundColor: ['#262636', '#A6FF00', '#262636'] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-[#262636] rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} className="h-2" />
              </div>

              {/* Input Area */}
              <div className="p-3 bg-[#161622] border-t border-[#262636] flex items-center gap-2 relative z-10">
                <button 
                  type="button"
                  onClick={() => setInputValue(prev => prev + ' 😊 ')}
                  title="Inserir emoji"
                  className="text-[#8A8A9E] p-2 hover:text-mecura-neon transition-colors cursor-pointer"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
                </button>
                <input 
                  type="text" 
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Digite aqui..." 
                  disabled={isTyping}
                  className="flex-1 bg-transparent text-[13px] focus:outline-none text-white placeholder-[#8A8A9E] disabled:opacity-50"
                />
                <button 
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isTyping}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    inputValue.trim() ? 'bg-mecura-neon text-[#0A0A0F] shadow-[0_0_10px_rgba(166,255,0,0.4)]' : 'bg-[#262636] text-[#8A8A9E]'
                  }`}
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

