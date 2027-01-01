import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Trophy,
  Users,
  Swords,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ChevronRight,
  Award,
  Sparkles,
  ScrollText,
  AlertCircle,
  Check,
  Download,
  Upload,
  Save,
  ArrowLeft,
  FolderKanban,
  Zap,
  Calendar,
  MapPin,
  Share2,
  Image as ImageIcon,
  Search
} from 'lucide-react';

const STORAGE_KEY = 'optcg_arena_space_black_v4';

// Líderes reais de One Piece TCG
const OPTCG_LEADERS = [
  { name: 'Monkey.D.Luffy (OP05-060)', color: 'Roxo' },
  { name: 'Roronoa Zoro (OP01-001)', color: 'Vermelho' },
  { name: 'Trafalgar Law (ST10-001)', color: 'Vermelho/Roxo' },
  { name: 'Enel (OP05-098)', color: 'Amarelo' },
  { name: 'Rob Lucci (OP07-079)', color: 'Preto' },
  { name: 'Sakazuki (OP05-041)', color: 'Azul/Preto' },
  { name: 'Charlotte Katakuri (OP03-099)', color: 'Amarelo' },
  { name: 'Yamato (OP06-022)', color: 'Verde/Amarelo' },
  { name: 'Donquixote Doflamingo (OP01-060)', color: 'Azul' },
  { name: 'Boa Hancock (OP07-038)', color: 'Azul' },
  { name: 'Gecko Moria (OP06-080)', color: 'Preto' },
  { name: 'Jewelry Bonney (OP07-019)', color: 'Verde' }
];

const DEMO_PLAYERS_DATA = [
  { name: 'Lucas Mendes', nick: 'LuffyKing', leader: 'Monkey.D.Luffy (OP05-060)', code: 'OP05-LUFFY-8821' },
  { name: 'Rafael Silva', nick: 'SantoryuBR', leader: 'Roronoa Zoro (OP01-001)', code: 'OP01-ZORO-4412' },
  { name: 'Beatriz Costa', nick: 'TrafalgarB', leader: 'Trafalgar Law (ST10-001)', code: 'ST10-LAW-9034' },
  { name: 'Gabriel Rocha', nick: 'GodEnel', leader: 'Enel (OP05-098)', code: 'OP05-ENEL-1129' },
  { name: 'Matheus Alves', nick: 'CP0_Lucci', leader: 'Rob Lucci (OP07-079)', code: 'OP07-LUCCI-5567' },
  { name: 'Mariana Souza', nick: 'AdmiralSaka', leader: 'Sakazuki (OP05-041)', code: 'OP05-SAKA-3301' },
  { name: 'Pedro Oliveira', nick: 'MochiKatakuri', leader: 'Charlotte Katakuri (OP03-099)', code: 'OP03-KATA-7740' },
  { name: 'Juliana Lima', nick: 'WanoYamato', leader: 'Yamato (OP06-022)', code: 'OP06-YAMA-6192' },
  { name: 'Thiago Ferreira', nick: 'JokerDoffy', leader: 'Donquixote Doflamingo (OP01-060)', code: 'OP01-DOFFY-2048' },
  { name: 'Camila Martins', nick: 'PirateEmpress', leader: 'Boa Hancock (OP07-038)', code: 'OP07-BOA-8910' }
];

const uid = () => Math.random().toString(36).substring(2, 9);

const createEmptyConfig = () => ({
  name: '',
  date: new Date().toISOString().slice(0, 10),
  time: '19:30',
  location: 'Loja Local / Presencial',
  format: 'round_robin_top8', // 'elimination' | 'swiss' | 'round_robin_top8'
  requireDeck: true,
  maxDecksPerPlayer: 1,
  hideDecksUntilTop8: true
});

// Algoritmo Circle Method para Pontos Corridos (Round-Robin: todos contra todos)
const generateRoundRobinRounds = (participantList) => {
  const list = participantList.map((p) => p.id);
  if (list.length % 2 === 1) list.push('BYE');
  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const generated = [];

  let current = [...list];
  for (let r = 0; r < totalRounds; r++) {
    const matches = [];
    let tableNum = 1;
    for (let i = 0; i < half; i++) {
      const p1Id = current[i];
      const p2Id = current[n - 1 - i];
      if (p1Id === 'BYE' && p2Id === 'BYE') continue;
      if (p1Id === 'BYE' || p2Id === 'BYE') {
        matches.push({
          id: uid(),
          table: 0,
          p1Id: p1Id === 'BYE' ? p2Id : p1Id,
          p2Id: null,
          isBye: true,
          result: 'p1'
        });
      } else {
        matches.push({
          id: uid(),
          table: tableNum++,
          p1Id,
          p2Id,
          isBye: false,
          result: null
        });
      }
    }
    matches.sort((a, b) => (a.isBye ? 1 : b.isBye ? -1 : a.table - b.table));
    generated.push({ number: r + 1, matches });
    const last = current.pop();
    current.splice(1, 0, last);
  }
  return generated;
};

// Cálculo de classificação (Standings) com OMW%
const calculateStandings = (players = [], rounds = []) => {
  const statsMap = {};
  players.forEach((p) => {
    statsMap[p.id] = {
      ...p,
      wins: 0,
      draws: 0,
      losses: 0,
      byes: 0,
      played: 0,
      remaining: 0,
      totalMatches: 0,
      points: 0,
      opponents: [],
      matchWinPct: 0,
      omwPct: 0
    };
  });

  rounds.forEach((round) => {
    round.matches.forEach((m) => {
      const p1 = statsMap[m.p1Id];
      const p2 = m.p2Id ? statsMap[m.p2Id] : null;
      if (p1) p1.totalMatches += 1;
      if (p2) p2.totalMatches += 1;
      if (!m.result) {
        if (p1) p1.remaining += 1;
        if (p2) p2.remaining += 1;
        return;
      }
      if (p1) p1.played += 1;
      if (p2) p2.played += 1;
      if (m.isBye && p1) {
        p1.wins += 1;
        p1.byes += 1;
        p1.points += 3;
        return;
      }
      if (p1 && p2) {
        p1.opponents.push(p2.id);
        p2.opponents.push(p1.id);
        if (m.result === 'p1') {
          p1.wins += 1;
          p1.points += 3;
          p2.losses += 1;
        } else if (m.result === 'p2') {
          p2.wins += 1;
          p2.points += 3;
          p1.losses += 1;
        } else if (m.result === 'draw') {
          p1.draws += 1;
          p2.draws += 1;
          p1.points += 1;
          p2.points += 1;
        }
      }
    });
  });

  Object.values(statsMap).forEach((s) => {
    const played = s.wins + s.draws + s.losses;
    const rawPct = played > 0 ? s.points / (played * 3) : 0;
    s.matchWinPct = Math.max(0.33, rawPct);
  });

  Object.values(statsMap).forEach((s) => {
    if (s.opponents.length === 0) {
      s.omwPct = 0.33;
    } else {
      const sum = s.opponents.reduce((acc, oppId) => acc + (statsMap[oppId]?.matchWinPct || 0.33), 0);
      s.omwPct = sum / s.opponents.length;
    }
  });

  return Object.values(statsMap).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.omwPct !== a.omwPct) return b.omwPct - a.omwPct;
    return b.wins - a.wins;
  });
};

// Pareamento Suíço sem repetir confrontos
const generateSwissPairings = (currentStandings, pastRounds) => {
  const playedPairs = new Set();
  const hadBye = new Set();

  pastRounds.forEach((r) => {
    r.matches.forEach((m) => {
      if (m.isBye) hadBye.add(m.p1Id);
      else if (m.p1Id && m.p2Id) {
        playedPairs.add(`${m.p1Id}-${m.p2Id}`);
        playedPairs.add(`${m.p2Id}-${m.p1Id}`);
      }
    });
  });

  let pool = currentStandings.filter((p) => p.checkedIn);
  if (pastRounds.length === 0) pool = [...pool].sort(() => Math.random() - 0.5);

  const matches = [];
  const used = new Set();

  if (pool.length % 2 === 1) {
    let byeIdx = pool.length - 1;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!hadBye.has(pool[i].id)) {
        byeIdx = i;
        break;
      }
    }
    const byePlayer = pool[byeIdx];
    used.add(byePlayer.id);
    matches.push({ id: uid(), table: 0, p1Id: byePlayer.id, p2Id: null, isBye: true, result: 'p1' });
  }

  let tableNum = 1;
  for (let i = 0; i < pool.length; i++) {
    const p1 = pool[i];
    if (used.has(p1.id)) continue;

    let p2 = null;
    for (let j = i + 1; j < pool.length; j++) {
      const candidate = pool[j];
      if (!used.has(candidate.id) && !playedPairs.has(`${p1.id}-${candidate.id}`)) {
        p2 = candidate;
        break;
      }
    }
    if (!p2) {
      for (let j = i + 1; j < pool.length; j++) {
        const candidate = pool[j];
        if (!used.has(candidate.id)) {
          p2 = candidate;
          break;
        }
      }
    }
    if (p2) {
      used.add(p1.id);
      used.add(p2.id);
      matches.push({ id: uid(), table: tableNum++, p1Id: p1.id, p2Id: p2.id, isBye: false, result: null });
    }
  }

  matches.sort((a, b) => (a.isBye ? 1 : b.isBye ? -1 : a.table - b.table));
  return matches;
};

// Chaveamento de Eliminação Simples
const buildEliminationBracket = (participantList) => {
  const count = participantList.length;
  const size = Math.pow(2, Math.ceil(Math.log2(Math.max(2, count))));
  const shuffled = [...participantList];
  while (shuffled.length < size) shuffled.push(null);

  const round1Matches = [];
  for (let i = 0; i < size / 2; i++) {
    const p1 = shuffled[i];
    const p2 = shuffled[size - 1 - i];
    const isBye = !p1 || !p2;
    round1Matches.push({
      id: uid(),
      label: size === 8 ? `QF ${i + 1}` : `J${i + 1}`,
      p1Id: p1 ? p1.id : null,
      p2Id: p2 ? p2.id : null,
      winnerId: isBye ? (p1 ? p1.id : p2 ? p2.id : null) : null
    });
  }

  const roundsArray = [round1Matches];
  let currentSize = round1Matches.length;
  while (currentSize > 1) {
    currentSize = currentSize / 2;
    const nextMatches = Array.from({ length: currentSize }, (_, idx) => ({
      id: uid(),
      label: currentSize === 1 ? 'FINAL' : currentSize === 2 ? `SEMI ${idx + 1}` : `R-${currentSize}-${idx + 1}`,
      p1Id: null,
      p2Id: null,
      winnerId: null
    }));
    roundsArray.push(nextMatches);
  }

  if (roundsArray.length > 1) {
    roundsArray[0].forEach((m, idx) => {
      if (m.winnerId) {
        const nextIdx = Math.floor(idx / 2);
        if (idx % 2 === 0) roundsArray[1][nextIdx].p1Id = m.winnerId;
        else roundsArray[1][nextIdx].p2Id = m.winnerId;
      }
    });
  }
  return roundsArray;
};

const getFormatMeta = (format) => {
  if (format === 'elimination') {
    return {
      label: 'MATA-MATA 1X1',
      badgeClass: 'text-[#FF9A5C] border-[#5C2700] bg-[#5C2700]/40'
    };
  }
  if (format === 'swiss') {
    return {
      label: 'SUÍÇO (ATÉ X-0)',
      badgeClass: 'text-[#F2EDE4] border-[#3A3A4D] bg-[#1B1B26]'
    };
  }
  return {
    label: 'PONTOS CORRIDOS + TOP 8',
    badgeClass: 'text-[#E87A33] border-[#CC5500]/50 bg-[#5C2700]/30'
  };
};

const getStatusMeta = (status) => {
  switch (status) {
    case 'running':
      return { label: 'EM ANDAMENTO', cls: 'text-[#E87A33] border-[#CC5500]/50 bg-[#5C2700]/35' };
    case 'top8':
      return { label: 'TOP 8 / MATA-MATA', cls: 'text-[#FF9A5C] border-[#E87A33]/50 bg-[#5C2700]/50' };
    case 'finished':
      return { label: 'FINALIZADO', cls: 'text-[#3DDC97] border-[#3DDC97]/40 bg-[#3DDC97]/10' };
    default:
      return { label: 'INSCRIÇÕES', cls: 'text-[#B8B3A8] border-[#3A3A4D] bg-[#1B1B26]' };
  }
};

export default function App() {
  const fileInputRef = useRef(null);

  // Estado persistente multi-torneio
  const [tournaments, setTournaments] = useState([]);
  const [activeTournamentId, setActiveTournamentId] = useState(null);
  const [screen, setScreen] = useState('create'); // 'create' | 'list' | 'manage'
  const [manageTab, setManageTab] = useState('players'); // 'players' | 'rounds' | 'standings' | 'bracket'
  const [hasHydrated, setHasHydrated] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);

  // Confirmação inline de exclusão
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Formulário Tela 1: Criar Torneio
  const [newConfig, setNewConfig] = useState(createEmptyConfig());

  // Estado local da Tela 3
  const [timerSeconds, setTimerSeconds] = useState(35 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [revealDecksOverride, setRevealDecksOverride] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerNick, setNewPlayerNick] = useState('');
  const [newPlayerDecks, setNewPlayerDecks] = useState([{ leader: OPTCG_LEADERS[0].name, code: '' }]);
  const [reportViewMode, setReportViewMode] = useState('round'); // 'round' | 'player'
  const [selectedReportPlayerId, setSelectedReportPlayerId] = useState('');
  const [selectedReportOpponentId, setSelectedReportOpponentId] = useState(''); // '' = todos os oponentes
  const [reportPlayerSearch, setReportPlayerSearch] = useState('');
  const [reportMatchFilter, setReportMatchFilter] = useState('all'); // 'all' | 'pending' | 'done'

  // 1. Hidratação completa da sessão no localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.tournaments)) {
          setTournaments(parsed.tournaments);
          setLastSavedAt(parsed.savedAt || null);
          if (typeof parsed.timerSeconds === 'number') {
            setTimerSeconds(parsed.timerSeconds);
          }
          if (parsed.manageTab) {
            setManageTab(parsed.manageTab);
          }
          if (
            parsed.activeTournamentId &&
            parsed.tournaments.some((t) => t.id === parsed.activeTournamentId)
          ) {
            setActiveTournamentId(parsed.activeTournamentId);
            setScreen(parsed.screen || 'manage');
          } else if (parsed.tournaments.length > 0) {
            setScreen(parsed.screen === 'create' ? 'create' : 'list');
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar localStorage:', err);
    } finally {
      setHasHydrated(true);
    }
  }, []);

  // 2. Salvamento automático da sessão inteira no localStorage
  useEffect(() => {
    if (!hasHydrated) return;
    try {
      const now = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: '4.0',
          savedAt: now,
          tournaments,
          activeTournamentId,
          screen,
          manageTab,
          timerSeconds
        })
      );
      setLastSavedAt(now);
    } catch (err) {
      console.error('Erro ao salvar localStorage:', err);
    }
  }, [hasHydrated, tournaments, activeTournamentId, screen, manageTab, timerSeconds]);

  // Torneio ativo
  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId) || null,
    [tournaments, activeTournamentId]
  );

  // Sincroniza quantidade de decks no formulário de jogador
  useEffect(() => {
    if (!activeTournament) return;
    const target = Math.max(1, Number(activeTournament.config.maxDecksPerPlayer) || 1);
    setNewPlayerDecks((prev) => {
      if (prev.length === target) return prev;
      if (prev.length < target) {
        return [
          ...prev,
          ...Array.from({ length: target - prev.length }, () => ({
            leader: OPTCG_LEADERS[0].name,
            code: ''
          }))
        ];
      }
      return prev.slice(0, target);
    });
  }, [activeTournament?.config.maxDecksPerPlayer, activeTournamentId]);

  // Temporizador de rodada
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          showToast('TEMPO DE RODADA ESGOTADO!', 'error');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Mantém os jogadores selecionados no filtro "Por Jogador" sempre válidos
  useEffect(() => {
    if (!activeTournament || activeTournament.players.length === 0) {
      setSelectedReportPlayerId('');
      setSelectedReportOpponentId('');
      return;
    }
    const exists = activeTournament.players.some((p) => String(p.id) === String(selectedReportPlayerId));
    if (!exists) {
      setSelectedReportPlayerId(String(activeTournament.players[0].id));
    }
    if (
      selectedReportOpponentId &&
      (String(selectedReportOpponentId) === String(selectedReportPlayerId) ||
        !activeTournament.players.some((p) => String(p.id) === String(selectedReportOpponentId)))
    ) {
      setSelectedReportOpponentId('');
    }
  }, [activeTournament?.id, activeTournament?.players, selectedReportPlayerId, selectedReportOpponentId]);

  const updateActiveTournament = (updater) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === activeTournamentId ? updater(t) : t))
    );
  };

  // Criar novo torneio -> vai direto para Tela 3
  const handleCreateTournament = (e) => {
    e.preventDefault();
    const title = newConfig.name.trim();
    if (!title) {
      showToast('Informe o nome do torneio para continuar.', 'error');
      return;
    }
    const created = {
      id: uid(),
      createdAt: new Date().toISOString(),
      config: {
        ...newConfig,
        name: title,
        maxDecksPerPlayer: Math.max(1, Number(newConfig.maxDecksPerPlayer) || 1)
      },
      status: 'registration',
      players: [],
      rounds: [],
      currentRoundIndex: 0,
      top8Bracket: null
    };
    setTournaments((prev) => [created, ...prev]);
    setActiveTournamentId(created.id);
    setManageTab('players');
    setScreen('manage');
    setNewConfig(createEmptyConfig());
    setTimerRunning(false);
    setTimerSeconds(35 * 60);
    showToast(`Torneio "${title}" criado! Agora adicione os jogadores.`, 'success');
  };

  // Carregar Demo 10 Jogadores
  const handleCreateDemoTournament = () => {
    const demoPlayers = DEMO_PLAYERS_DATA.map((p, idx) => ({
      id: `demo-${uid()}-${idx}`,
      name: p.name,
      nick: p.nick,
      checkedIn: true,
      decks: [{ leader: p.leader, code: p.code }]
    }));
    const demo = {
      id: uid(),
      createdAt: new Date().toISOString(),
      config: {
        name: 'Grand Line Cup — DEMO',
        date: new Date().toISOString().slice(0, 10),
        time: '20:00',
        location: 'Arena Vila Mariana',
              format: newConfig.format || 'round_robin_top8',
        requireDeck: true,
        maxDecksPerPlayer: 1,
        hideDecksUntilTop8: true
      },
      status: 'registration',
      players: demoPlayers,
      rounds: [],
      currentRoundIndex: 0,
      top8Bracket: null
    };
    setTournaments((prev) => [demo, ...prev]);
    setActiveTournamentId(demo.id);
    setManageTab('players');
    setScreen('manage');
    showToast('Torneio Demo carregado com 10 jogadores!', 'success');
  };

  // Exportar JSON
  const handleExportTournament = (tournament) => {
    const target = tournament || activeTournament;
    if (!target) return;
    const payload = {
      app: 'OPTCG Arena',
      version: '4.0',
      exportedAt: new Date().toISOString(),
      ...target,
      standings: calculateStandings(target.players, target.rounds)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (target.config.name || 'torneio-optcg').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`"${target.config.name}" exportado em .json!`, 'success');
  };

  // Importar JSON
  const handleImportTournament = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (!parsed.config || !Array.isArray(parsed.players)) {
          throw new Error('Estrutura inválida.');
        }
        const imported = {
          id: uid(),
          createdAt: new Date().toISOString(),
          config: { ...createEmptyConfig(), ...parsed.config },
          status: parsed.status || 'registration',
          players: parsed.players || [],
          rounds: parsed.rounds || [],
          currentRoundIndex: parsed.currentRoundIndex || 0,
          top8Bracket: parsed.top8Bracket || null
        };
        setTournaments((prev) => [imported, ...prev]);
        setActiveTournamentId(imported.id);
        setManageTab(imported.top8Bracket ? 'bracket' : imported.rounds?.length ? 'rounds' : 'players');
        setScreen('manage');
        showToast(`Torneio "${imported.config.name}" importado!`, 'success');
      } catch (err) {
        showToast('Arquivo JSON inválido. Verifique o formato.', 'error');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Excluir torneio
  const handleDeleteTournament = (id) => {
    setTournaments((prev) => prev.filter((t) => t.id !== id));
    if (activeTournamentId === id) {
      setActiveTournamentId(null);
      setScreen('list');
    }
    setPendingDeleteId(null);
    showToast('Torneio excluído do navegador.', 'info');
  };

  // Dados derivados do torneio ativo
  const standings = useMemo(
    () => (activeTournament ? calculateStandings(activeTournament.players, activeTournament.rounds) : []),
    [activeTournament]
  );

  const undefeatedPlayers = useMemo(
    () => standings.filter((s) => s.losses === 0 && s.draws === 0 && s.wins > 0),
    [standings]
  );

  const allMatchesReported = useMemo(() => {
    if (!activeTournament || activeTournament.rounds.length === 0) return false;
    return activeTournament.rounds.every((r) => r.matches.every((m) => Boolean(m.result)));
  }, [activeTournament]);

  const areDecksVisible = useMemo(() => {
    if (!activeTournament) return false;
    if (revealDecksOverride) return true;
    if (!activeTournament.config.hideDecksUntilTop8) return true;
    return activeTournament.status === 'top8' || activeTournament.status === 'finished';
  }, [activeTournament, revealDecksOverride]);

  const getPlayer = (id) => activeTournament?.players.find((p) => p.id === id) || null;

  const champion = useMemo(() => {
    if (!activeTournament) return null;
    if (activeTournament.top8Bracket?.length) {
      const finalRound = activeTournament.top8Bracket[activeTournament.top8Bracket.length - 1];
      if (finalRound?.[0]?.winnerId) return getPlayer(finalRound[0].winnerId);
    }
    if (activeTournament.status === 'finished' && activeTournament.config.format === 'swiss' && standings[0]) {
      return standings[0];
    }
    return null;
  }, [activeTournament, standings]);

  // Adicionar Jogador
  const handleAddPlayer = (e) => {
    e.preventDefault();
    if (!activeTournament) return;
    if (activeTournament.status !== 'registration') {
      showToast('Inscrições encerradas para este torneio.', 'error');
      return;
    }
    if (!newPlayerName.trim() || !newPlayerNick.trim()) {
      showToast('Preencha nome completo e nick do jogador.', 'error');
      return;
    }
    if (activeTournament.config.requireDeck && newPlayerDecks.some((d) => !d.leader.trim())) {
      showToast('Selecione o Líder de todos os decks obrigatórios.', 'error');
      return;
    }
    const player = {
      id: uid(),
      name: newPlayerName.trim(),
      nick: newPlayerNick.trim(),
      checkedIn: true,
      decks: activeTournament.config.requireDeck
        ? newPlayerDecks.map((d) => ({ ...d }))
        : newPlayerDecks.filter((d) => d.code.trim() !== '')
    };
    updateActiveTournament((t) => ({ ...t, players: [...t.players, player] }));
    setNewPlayerName('');
    setNewPlayerNick('');
    showToast(`Jogador "${player.nick}" registrado!`, 'success');
  };

  // Preencher Demo 10 Jogadores na aba Jogadores
  const handleFillDemoPlayers = () => {
    if (!activeTournament || activeTournament.status !== 'registration') return;
    const deckCount = Math.max(1, Number(activeTournament.config.maxDecksPerPlayer) || 1);
    const demoPlayers = DEMO_PLAYERS_DATA.map((p, idx) => ({
      id: uid(),
      name: p.name,
      nick: p.nick,
      checkedIn: true,
      decks: Array.from({ length: deckCount }, (_, dIdx) => ({
        leader: dIdx === 0 ? p.leader : OPTCG_LEADERS[(idx + dIdx + 2) % OPTCG_LEADERS.length].name,
        code: dIdx === 0 ? p.code : `DECK-${idx + 1}-${dIdx + 1}`
      }))
    }));
    updateActiveTournament((t) => ({ ...t, players: demoPlayers }));
    showToast('10 jogadores demo adicionados com sucesso!', 'success');
  };

  // Iniciar Torneio
  const handleStartTournament = () => {
    if (!activeTournament) return;
    const activePlayers = activeTournament.players.filter((p) => p.checkedIn);
    if (activePlayers.length < 2) {
      showToast('Mínimo de 2 jogadores com check-in para iniciar.', 'error');
      return;
    }

    if (activeTournament.config.format === 'elimination') {
      const bracket = buildEliminationBracket(activePlayers);
      updateActiveTournament((t) => ({ ...t, top8Bracket: bracket, status: 'top8' }));
      setManageTab('bracket');
      showToast('Mata-mata iniciado!', 'success');
    } else if (activeTournament.config.format === 'round_robin_top8') {
      const rrRounds = generateRoundRobinRounds(activePlayers);
      updateActiveTournament((t) => ({ ...t, rounds: rrRounds, currentRoundIndex: 0, status: 'running' }));
      setManageTab('rounds');
      setTimerSeconds(35 * 60);
      setTimerRunning(false);
      showToast(`Pontos Corridos iniciado! ${rrRounds.length} rodadas geradas.`, 'success');
    } else {
      const firstMatches = generateSwissPairings(activePlayers, []);
      updateActiveTournament((t) => ({
        ...t,
        rounds: [{ number: 1, matches: firstMatches }],
        currentRoundIndex: 0,
        status: 'running'
      }));
      setManageTab('rounds');
      setTimerSeconds(35 * 60);
      setTimerRunning(false);
      showToast('Suíço (até X-0) iniciado! Rodada 1 gerada.', 'success');
    }
  };

  // Reportar resultado de partida
  const reportMatchResult = (roundIdx, matchId, result) => {
    updateActiveTournament((t) => ({
      ...t,
      rounds: t.rounds.map((r, idx) =>
        idx !== roundIdx
          ? r
          : { ...r, matches: r.matches.map((m) => (m.id === matchId ? { ...m, result } : m)) }
      )
    }));
  };

  // Próxima rodada Suíça
  const handleNextSwissRound = () => {
    if (!activeTournament) return;
    const currentRound = activeTournament.rounds[activeTournament.currentRoundIndex];
    if (currentRound.matches.some((m) => !m.result)) {
      showToast('Reporte todos os resultados da rodada atual.', 'error');
      return;
    }
    const activeCount = activeTournament.players.filter((p) => p.checkedIn).length;
    const maxRounds = Math.max(1, activeCount - 1);
    if (undefeatedPlayers.length <= 1 || activeTournament.rounds.length >= maxRounds) {
      updateActiveTournament((t) => ({ ...t, status: 'finished' }));
      setManageTab('standings');
      showToast(
        undefeatedPlayers.length === 1
          ? `Suíço encerrado! Invicto (X-0): ${undefeatedPlayers[0].nick}!`
          : 'Suíço encerrado! Confira a classificação.',
        'success'
      );
      return;
    }
    const nextMatches = generateSwissPairings(standings, activeTournament.rounds);
    updateActiveTournament((t) => ({
      ...t,
      rounds: [...t.rounds, { number: t.rounds.length + 1, matches: nextMatches }],
      currentRoundIndex: t.rounds.length
    }));
    setTimerSeconds(35 * 60);
    setTimerRunning(false);
    showToast(`Rodada ${activeTournament.rounds.length + 1} gerada!`, 'success');
  };

  // Corte Top 8 (1ºx8º, 4ºx5º, 2ºx7º, 3ºx6º)
  const handleCutToTop8 = () => {
    if (!activeTournament) return;
    if (activeTournament.config.format === 'round_robin_top8' && !allMatchesReported) {
      showToast('Finalize todas as partidas antes do corte para o Top 8.', 'error');
      return;
    }
    const top8 = standings.slice(0, 8);
    if (top8.length < 4) {
      showToast('Mínimo de 4 jogadores para o corte.', 'error');
      return;
    }
    let bracket;
    if (top8.length === 8) {
      bracket = [
        [
          { id: uid(), label: 'QF 1 (1º x 8º)', p1Id: top8[0].id, p2Id: top8[7].id, winnerId: null },
          { id: uid(), label: 'QF 2 (4º x 5º)', p1Id: top8[3].id, p2Id: top8[4].id, winnerId: null },
          { id: uid(), label: 'QF 3 (2º x 7º)', p1Id: top8[1].id, p2Id: top8[6].id, winnerId: null },
          { id: uid(), label: 'QF 4 (3º x 6º)', p1Id: top8[2].id, p2Id: top8[5].id, winnerId: null }
        ],
        [
          { id: uid(), label: 'SEMI 1', p1Id: null, p2Id: null, winnerId: null },
          { id: uid(), label: 'SEMI 2', p1Id: null, p2Id: null, winnerId: null }
        ],
        [{ id: uid(), label: 'GRANDE FINAL', p1Id: null, p2Id: null, winnerId: null }]
      ];
    } else {
      bracket = buildEliminationBracket(top8);
    }
    updateActiveTournament((t) => ({ ...t, top8Bracket: bracket, status: 'top8' }));
    setManageTab('bracket');
    showToast('Corte para o Top 8 gerado!', 'success');
  };

  // Vencedor no Bracket
  const handleBracketWinner = (rIdx, mIdx, winnerId) => {
    if (!winnerId || !activeTournament) return;
    updateActiveTournament((t) => {
      const next = t.top8Bracket.map((r) => r.map((m) => ({ ...m })));
      next[rIdx][mIdx].winnerId = winnerId;
      let nextStatus = t.status;
      if (rIdx + 1 < next.length) {
        const nextMatchIdx = Math.floor(mIdx / 2);
        if (mIdx % 2 === 0) next[rIdx + 1][nextMatchIdx].p1Id = winnerId;
        else next[rIdx + 1][nextMatchIdx].p2Id = winnerId;
        next[rIdx + 1][nextMatchIdx].winnerId = null;
      } else {
        nextStatus = 'finished';
      }
      return { ...t, top8Bracket: next, status: nextStatus };
    });
  };

  // Gerar e compartilhar imagem da tabela de classificação (Canvas nativo, zero dependências)
  const handleShareStandingsImage = () => {
    if (!activeTournament || standings.length === 0) {
      showToast('Não há jogadores na classificação para gerar imagem.', 'error');
      return;
    }

    const rowHeight = 58;
    const headerHeight = 165;
    const tableHeaderHeight = 46;
    const footerHeight = 56;
    const width = 1080;
    const height = headerHeight + tableHeaderHeight + standings.length * rowHeight + footerHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fundo Space Black
    ctx.fillStyle = '#0A0A0F';
    ctx.fillRect(0, 0, width, height);

    // Card principal
    const pad = 32;
    ctx.fillStyle = '#12121A';
    ctx.strokeStyle = '#272735';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, 16);
    ctx.fill();
    ctx.stroke();

    // Faixa laranja superior
    ctx.fillStyle = '#CC5500';
    ctx.fillRect(pad + 1, pad + 1, width - pad * 2 - 2, 6);

    // Cabeçalho
    ctx.fillStyle = '#CC5500';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText('OPTCG ARENA  •  CLASSIFICAÇÃO', pad + 32, pad + 48);

    ctx.fillStyle = '#F2EDE4';
    ctx.font = 'bold 34px "Space Grotesk", sans-serif';
    const title = activeTournament.config.name || 'Torneio OPTCG';
    ctx.fillText(title.length > 42 ? title.slice(0, 42) + '…' : title, pad + 32, pad + 92);

    const fmtLabel = getFormatMeta(activeTournament.config.format).label;
    const stLabel = getStatusMeta(activeTournament.status).label;
    ctx.fillStyle = '#B8B3A8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `${fmtLabel}  |  ${stLabel}  |  ${standings.length} JOGADORES  |  ${activeTournament.config.date || ''}`,
      pad + 32,
      pad + 124
    );

    // Cabeçalho da tabela
    const thY = headerHeight;
    ctx.fillStyle = '#1B1B26';
    ctx.fillRect(pad + 16, thY, width - pad * 2 - 32, tableHeaderHeight);

    ctx.fillStyle = '#8E887F';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText('POS', pad + 36, thY + 29);
    ctx.fillText('JOGADOR', pad + 120, thY + 29);
    ctx.textAlign = 'center';
    ctx.fillText('PTS', width - 410, thY + 29);
    ctx.fillText('J / F', width - 310, thY + 29);
    ctx.fillText('V - E - D', width - 205, thY + 29);
    ctx.fillText('OMW%', width - 95, thY + 29);
    ctx.textAlign = 'left';

    // Linhas
    standings.forEach((s, idx) => {
      const y = headerHeight + tableHeaderHeight + idx * rowHeight;
      const isTop8 = idx < 8 && activeTournament.config.format === 'round_robin_top8';
      const isUndefeated = s.losses === 0 && s.draws === 0 && s.wins > 0;

      if (isTop8) {
        ctx.fillStyle = 'rgba(92, 39, 0, 0.22)';
        ctx.fillRect(pad + 16, y, width - pad * 2 - 32, rowHeight);
      } else if (idx % 2 === 1) {
        ctx.fillStyle = 'rgba(27, 27, 38, 0.35)';
        ctx.fillRect(pad + 16, y, width - pad * 2 - 32, rowHeight);
      }

      // Divisor
      ctx.strokeStyle = '#272735';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad + 16, y + rowHeight);
      ctx.lineTo(width - pad - 16, y + rowHeight);
      ctx.stroke();

      // Badge POS
      ctx.fillStyle = idx === 0 ? '#CC5500' : '#1B1B26';
      ctx.beginPath();
      ctx.roundRect(pad + 32, y + 12, 42, 34, 8);
      ctx.fill();
      if (idx !== 0) {
        ctx.strokeStyle = '#3A3A4D';
        ctx.stroke();
      }
      ctx.fillStyle = idx === 0 ? '#0A0A0F' : '#F2EDE4';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${idx + 1}º`, pad + 53, y + 34);
      ctx.textAlign = 'left';

      // Nick e Nome
      ctx.fillStyle = '#F2EDE4';
      ctx.font = 'bold 19px "Space Grotesk", sans-serif';
      const nickText = s.nick.length > 26 ? s.nick.slice(0, 26) + '…' : s.nick;
      ctx.fillText(nickText, pad + 120, y + 28);

      let badgeX = pad + 120 + ctx.measureText(nickText).width + 12;
      if (isTop8) {
        ctx.fillStyle = 'rgba(92, 39, 0, 0.85)';
        ctx.beginPath();
        ctx.roundRect(badgeX, y + 11, 56, 20, 4);
        ctx.fill();
        ctx.fillStyle = '#FF9A5C';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.fillText('TOP 8', badgeX + 10, y + 25);
        badgeX += 64;
      }
      if (isUndefeated) {
        ctx.fillStyle = 'rgba(61, 220, 151, 0.18)';
        ctx.beginPath();
        ctx.roundRect(badgeX, y + 11, 42, 20, 4);
        ctx.fill();
        ctx.fillStyle = '#3DDC97';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.fillText('X-0', badgeX + 10, y + 25);
      }

      ctx.fillStyle = '#8E887F';
      ctx.font = '400 13px "Space Grotesk", sans-serif';
      ctx.fillText(s.name, pad + 120, y + 46);

      // Pontos, J/F, V-E-D, OMW%
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E87A33';
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.fillText(String(s.points), width - 410, y + 35);

      ctx.fillStyle = '#F2EDE4';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(`${s.played} / ${s.remaining}`, width - 310, y + 35);

      ctx.fillStyle = '#B8B3A8';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(`${s.wins} - ${s.draws} - ${s.losses}`, width - 205, y + 35);

      ctx.fillStyle = '#F2EDE4';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(`${(s.omwPct * 100).toFixed(1)}%`, width - 95, y + 35);
      ctx.textAlign = 'left';
    });

    // Rodapé
    ctx.fillStyle = '#8E887F';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `Gerado em ${new Date().toLocaleString('pt-BR')}  •  OPTCG Arena`,
      pad + 32,
      height - pad - 14
    );

    const safeName = (activeTournament.config.name || 'classificacao-optcg')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const fileName = `tabela-${safeName}.png`;

    canvas.toBlob((blob) => {
      if (!blob) {
        showToast('Erro ao gerar imagem da tabela.', 'error');
        return;
      }

      // Download direto e automático da imagem PNG
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Imagem da tabela baixada em PNG!', 'success');
    }, 'image/png');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0F] text-[#F2EDE4] pb-20 relative overflow-x-hidden selection:bg-[#CC5500]/40 selection:text-[#F2EDE4]">
      {/* Google Fonts: Space Grotesk & JetBrains Mono */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap');
        .font-space { font-family: 'Space Grotesk', system-ui, sans-serif; }
        .font-mono-tech { font-family: 'JetBrains Mono', monospace; }
        input:focus, select:focus, button:focus-visible {
          outline: 2px solid #FF9A5C;
          outline-offset: 1px;
        }
      `}</style>

      {/* Input oculto para importar JSON */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportTournament}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 z-50">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-lg border font-mono-tech text-xs uppercase tracking-wider shadow-2xl ${
              toast.type === 'error'
                ? 'bg-[#1B1B26] border-[#FF4D5E] text-[#FF4D5E]'
                : toast.type === 'success'
                ? 'bg-[#1B1B26] border-[#3DDC97] text-[#3DDC97]'
                : 'bg-[#1B1B26] border-[#CC5500] text-[#FF9A5C]'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* TOP NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#272735] bg-[#0A0A0F]/95 backdrop-blur-md font-space">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setScreen(tournaments.length > 0 ? 'list' : 'create')}
            className="flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-lg bg-[#5C2700]/60 border border-[#CC5500] flex items-center justify-center group-hover:bg-[#CC5500] transition-colors">
              <Zap className="w-5 h-5 text-[#FF9A5C] group-hover:text-[#0A0A0F] transition-colors" />
            </div>
            <div className="text-left">
              <div className="font-bold tracking-tight text-base sm:text-lg leading-none text-[#F2EDE4]">
                OPTCG <span className="text-[#CC5500]">Arena</span>
              </div>
              <div className="font-mono-tech text-[10px] tracking-wider text-[#8E887F] uppercase">
                GERENCIADOR DE TORNEIOS
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {lastSavedAt && (
              <span className="hidden md:inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-[#3DDC97] px-2.5 py-1 rounded-md bg-[#3DDC97]/10 border border-[#3DDC97]/30">
                <Save className="w-3 h-3" /> SALVO {lastSavedAt}
              </span>
            )}

            <button
              onClick={() => setScreen('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono-tech text-xs font-semibold uppercase tracking-wider border transition-colors ${
                screen === 'list'
                  ? 'bg-[#1B1B26] text-[#F2EDE4] border-[#CC5500]'
                  : 'bg-[#12121A] text-[#B8B3A8] border-[#272735] hover:border-[#3A3A4D] hover:text-[#F2EDE4]'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Meus Torneios</span> ({tournaments.length})
            </button>

            <button
              onClick={() => {
                setNewConfig(createEmptyConfig());
                setScreen('create');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-mono-tech text-xs font-bold uppercase tracking-wider bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Torneio
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 font-space">
        {/* TELA 1: CRIAR TORNEIO */}
        {screen === 'create' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#272735] pb-5">
              <div>
                <p className="font-mono-tech text-xs uppercase tracking-wider text-[#CC5500] mb-1">
                  NOVO EVENTO
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F2EDE4]">
                  Criar Torneio
                </h1>
              </div>
              <div className="flex flex-wrap gap-2">
                {tournaments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setScreen('list')}
                    className="px-4 py-2 rounded-md font-mono-tech text-xs uppercase tracking-wider font-semibold bg-[#12121A] border border-[#272735] hover:border-[#3A3A4D] text-[#B8B3A8] hover:text-[#F2EDE4] transition-colors"
                  >
                    Ver Meus Torneios
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCreateDemoTournament}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-mono-tech text-xs uppercase tracking-wider font-semibold bg-[#5C2700]/40 border border-[#CC5500]/60 text-[#FF9A5C] hover:bg-[#CC5500] hover:text-[#0A0A0F] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Carregar Demo 10 Jogadores
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateTournament} className="space-y-5">
              <section className="p-6 rounded-xl bg-[#12121A] border border-[#272735]">
                <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33] mb-4">
                  01. Identificação do Torneio
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block font-mono-tech text-[11px] uppercase tracking-wider text-[#8E887F] mb-1.5">
                      Nome do Torneio *
                    </label>
                    <input
                      type="text"
                      placeholder="Ex.: Grand Line Cup — Etapa 01"
                      value={newConfig.name}
                      onChange={(e) => setNewConfig({ ...newConfig, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-[#1B1B26] border border-[#272735] text-[#F2EDE4] placeholder:text-[#8E887F]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-tech text-[11px] uppercase tracking-wider text-[#8E887F] mb-1.5">
                      Data
                    </label>
                    <input
                      type="date"
                      value={newConfig.date}
                      onChange={(e) => setNewConfig({ ...newConfig, date: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#1B1B26] border border-[#272735] text-[#F2EDE4] font-mono-tech text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-tech text-[11px] uppercase tracking-wider text-[#8E887F] mb-1.5">
                      Local / Plataforma
                    </label>
                    <input
                      type="text"
                      placeholder="Ex.: Loja Local / Online"
                      value={newConfig.location}
                      onChange={(e) => setNewConfig({ ...newConfig, location: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#1B1B26] border border-[#272735] text-[#F2EDE4] text-sm"
                    />
                  </div>
                </div>
              </section>

              <section className="p-6 rounded-xl bg-[#12121A] border border-[#272735]">
                <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33] mb-4">
                  02. Formato do Torneio
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      id: 'elimination',
                      title: 'Mata-mata (Eliminação Simples)',
                      desc: 'Chave eliminatória direta até restar 1x1 na final, com byes automáticos.'
                    },
                    {
                      id: 'swiss',
                      title: 'Suíço Padrão (até X-0)',
                      desc: 'Sem repetir confrontos até restar apenas 1 jogador invicto (X-0).'
                    },
                    {
                      id: 'round_robin_top8',
                      title: 'Pontos Corridos + Top 8',
                      desc: 'Todos contra todos (Round-Robin) seguido de corte para o Top 8.'
                    }
                  ].map((fmt) => {
                    const selected = newConfig.format === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setNewConfig({ ...newConfig, format: fmt.id })}
                        className={`p-4 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#1B1B26] border-[#CC5500]'
                            : 'bg-[#1B1B26]/50 border-[#272735] hover:border-[#3A3A4D]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="font-bold text-sm text-[#F2EDE4] leading-snug">{fmt.title}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 text-[#CC5500] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#B8B3A8] leading-relaxed">{fmt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="p-6 rounded-xl bg-[#12121A] border border-[#272735]">
                <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33] mb-4">
                  03. Regras de Deck
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="flex items-center justify-between gap-3 p-4 rounded-lg bg-[#1B1B26] border border-[#272735] cursor-pointer hover:border-[#3A3A4D]">
                    <div>
                      <p className="text-sm font-semibold text-[#F2EDE4]">Exigir Decklist</p>
                      <p className="font-mono-tech text-[11px] uppercase text-[#8E887F]">Sim / Não</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={newConfig.requireDeck}
                      onChange={(e) => setNewConfig({ ...newConfig, requireDeck: e.target.checked })}
                      className="w-5 h-5 accent-[#CC5500]"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3 p-4 rounded-lg bg-[#1B1B26] border border-[#272735]">
                    <div>
                      <p className="text-sm font-semibold text-[#F2EDE4]">Decks por jogador</p>
                      <p className="font-mono-tech text-[11px] uppercase text-[#8E887F]">Mínimo 1</p>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={newConfig.maxDecksPerPlayer}
                      onChange={(e) =>
                        setNewConfig({ ...newConfig, maxDecksPerPlayer: Math.max(1, Number(e.target.value)) })
                      }
                      className="w-16 px-2 py-1.5 rounded-md bg-[#12121A] border border-[#3A3A4D] text-center font-mono-tech font-bold text-[#F2EDE4]"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-3 p-4 rounded-lg bg-[#1B1B26] border border-[#272735] cursor-pointer hover:border-[#3A3A4D]">
                    <div>
                      <p className="text-sm font-semibold text-[#F2EDE4]">Ocultar até Top 8</p>
                      <p className="font-mono-tech text-[11px] uppercase text-[#8E887F]">Listas secretas</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={newConfig.hideDecksUntilTop8}
                      onChange={(e) => setNewConfig({ ...newConfig, hideDecksUntilTop8: e.target.checked })}
                      className="w-5 h-5 accent-[#CC5500]"
                    />
                  </label>
                </div>
              </section>

              <button
                type="submit"
                className="w-full py-4 rounded-lg bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] font-mono-tech font-bold uppercase tracking-wider text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4 fill-current" />
                Criar Torneio
              </button>
            </form>
          </div>
        )}

        {/* TELA 2: MEUS TORNEIOS */}
        {screen === 'list' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#272735] pb-5">
              <div>
                <p className="font-mono-tech text-xs uppercase tracking-wider text-[#CC5500] mb-1">
                  SESSÃO SALVA NO NAVEGADOR
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-[#F2EDE4]">
                  Meus Torneios
                </h1>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-mono-tech text-xs uppercase tracking-wider font-semibold bg-[#12121A] border border-[#3A3A4D] text-[#F2EDE4] hover:border-[#CC5500] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar JSON
                </button>
                <button
                  onClick={() => {
                    setNewConfig(createEmptyConfig());
                    setScreen('create');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-mono-tech text-xs uppercase tracking-wider font-bold bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo Torneio
                </button>
              </div>
            </div>

            {tournaments.length === 0 ? (
              <div className="p-16 rounded-xl bg-[#12121A] border border-dashed border-[#3A3A4D] text-center space-y-4">
                <FolderKanban className="w-12 h-12 mx-auto text-[#8E887F]" />
                <p className="text-[#B8B3A8]">Nenhum torneio salvo ainda neste navegador.</p>
                <button
                  onClick={() => setScreen('create')}
                  className="px-6 py-2.5 rounded-md bg-[#CC5500] hover:bg-[#E87A33] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider"
                >
                  Criar Primeiro Torneio
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tournaments.map((t) => {
                  const fmt = getFormatMeta(t.config.format);
                  const st = getStatusMeta(t.status);
                  const isDeleting = pendingDeleteId === t.id;
                  return (
                    <div
                      key={t.id}
                      className="p-5 rounded-xl bg-[#12121A] border border-[#272735] hover:border-[#3A3A4D] transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`font-mono-tech text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${fmt.badgeClass}`}>
                            {fmt.label}
                          </span>
                          <span className={`font-mono-tech text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-[#F2EDE4] truncate">
                          {t.config.name}
                        </h3>
                        <div className="grid grid-cols-2 gap-2 font-mono-tech text-xs text-[#B8B3A8]">
                          <div className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#CC5500]" />
                            <span>{t.players.length} jog.</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Swords className="w-3.5 h-3.5 text-[#CC5500]" />
                            <span>R{t.rounds.length || 0}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#8E887F]" />
                            <span>{t.config.date || '--/--'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#8E887F]" />
                            <span className="truncate">{t.config.location || 'N/D'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#272735] flex items-center justify-between gap-2">
                        {isDeleting ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-mono-tech text-[11px] uppercase text-[#FF4D5E]">Confirmar?</span>
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2.5 py-1 rounded bg-[#1B1B26] border border-[#3A3A4D] text-[#F2EDE4] font-mono-tech text-[11px] uppercase"
                              >
                                Não
                              </button>
                              <button
                                onClick={() => handleDeleteTournament(t.id)}
                                className="px-2.5 py-1 rounded bg-[#FF4D5E] text-[#0A0A0F] font-mono-tech text-[11px] uppercase font-bold"
                              >
                                Excluir
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setActiveTournamentId(t.id);
                                setManageTab(t.top8Bracket ? 'bracket' : t.rounds.length ? 'rounds' : 'players');
                                setScreen('manage');
                              }}
                              className="flex-1 py-2 rounded-md bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider transition-colors"
                            >
                              Abrir
                            </button>
                            <button
                              onClick={() => handleExportTournament(t)}
                              title="Exportar JSON"
                              className="p-2 rounded-md bg-[#1B1B26] border border-[#272735] hover:border-[#3A3A4D] text-[#F2EDE4]"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setPendingDeleteId(t.id)}
                              title="Excluir Torneio"
                              className="p-2 rounded-md bg-[#1B1B26] border border-[#272735] hover:border-[#FF4D5E] text-[#FF4D5E]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TELA 3: GERENCIAMENTO DO TORNEIO */}
        {screen === 'manage' && activeTournament && (
          <div className="space-y-6">
            <div className="p-5 rounded-xl bg-[#12121A] border border-[#272735] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setScreen('list')}
                    className="inline-flex items-center gap-1 font-mono-tech text-xs uppercase tracking-wider text-[#E87A33] hover:text-[#FF9A5C]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Meus Torneios
                  </button>
                  <span className="text-[#3A3A4D]">|</span>
                  <span className={`font-mono-tech text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${getFormatMeta(activeTournament.config.format).badgeClass}`}>
                    {getFormatMeta(activeTournament.config.format).label}
                  </span>
                  <span className={`font-mono-tech text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${getStatusMeta(activeTournament.status).cls}`}>
                    {getStatusMeta(activeTournament.status).label}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4] tracking-tight">
                  {activeTournament.config.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleExportTournament(activeTournament)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md font-mono-tech text-xs uppercase tracking-wider font-semibold bg-[#1B1B26] border border-[#272735] hover:border-[#3A3A4D] text-[#F2EDE4]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar JSON
                </button>

                <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#1B1B26] border border-[#3A3A4D] font-mono-tech">
                  <Clock className={`w-4 h-4 ${timerRunning ? 'text-[#3DDC97]' : 'text-[#E87A33]'}`} />
                  <span className="text-base font-bold text-[#F2EDE4] tracking-wider">
                    {formatTimer(timerSeconds)}
                  </span>
                  <button
                    onClick={() => setTimerRunning((r) => !r)}
                    className="p-1 rounded hover:bg-[#12121A] text-[#F2EDE4]"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(35 * 60);
                    }}
                    className="p-1 rounded hover:bg-[#12121A] text-[#8E887F] hover:text-[#F2EDE4]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {champion && (
              <div className="p-5 rounded-xl bg-[#1B1B26] border border-[#3DDC97] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Award className="w-10 h-10 text-[#3DDC97]" />
                  <div>
                    <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[#3DDC97]">
                      CAMPEÃO DEFINIDO
                    </p>
                    <h2 className="text-2xl font-bold text-[#F2EDE4]">
                      {champion.nick}{' '}
                      <span className="text-sm font-normal text-[#B8B3A8]">({champion.name})</span>
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => handleExportTournament(activeTournament)}
                  className="px-4 py-2 rounded-md bg-[#3DDC97] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider"
                >
                  Baixar Resultado
                </button>
              </div>
            )}

            <div className="flex overflow-x-auto gap-2 border-b border-[#272735] pb-3">
              {[
                { id: 'players', label: `Jogadores & Decks (${activeTournament.players.length})`, icon: Users, onClick: () => setManageTab('players'), active: manageTab === 'players' },
                { id: 'rounds', label: `Rodadas (${activeTournament.rounds.length})`, icon: Swords, onClick: () => { setManageTab('rounds'); setReportViewMode('round'); }, active: manageTab === 'rounds' && reportViewMode === 'round' },
                { id: 'rounds_player', label: 'Reportar por Jogador', icon: Search, onClick: () => { setManageTab('rounds'); setReportViewMode('player'); }, active: manageTab === 'rounds' && reportViewMode === 'player' },
                { id: 'standings', label: 'Classificação', icon: ScrollText, onClick: () => setManageTab('standings'), active: manageTab === 'standings' },
                { id: 'bracket', label: 'Chaveamento / Bracket', icon: Trophy, onClick: () => setManageTab('bracket'), active: manageTab === 'bracket' }
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={tab.onClick}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md font-mono-tech text-xs font-semibold uppercase tracking-wider whitespace-nowrap border transition-colors ${
                      tab.active
                        ? 'bg-[#1B1B26] text-[#F2EDE4] border-[#CC5500]'
                        : 'bg-[#12121A] text-[#8E887F] border-[#272735] hover:text-[#F2EDE4] hover:border-[#3A3A4D]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {manageTab === 'players' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="p-5 rounded-xl bg-[#12121A] border border-[#272735] h-fit space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33]">
                      + Registrar Jogador
                    </h2>
                    {activeTournament.status === 'registration' && (
                      <button
                        type="button"
                        onClick={handleFillDemoPlayers}
                        className="font-mono-tech text-[10px] uppercase tracking-wider text-[#FF9A5C] hover:underline"
                      >
                        Demo (10)
                      </button>
                    )}
                  </div>
                  <form onSubmit={handleAddPlayer} className="space-y-3">
                    <input
                      type="text"
                      placeholder="Nome completo"
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#1B1B26] border border-[#272735] text-sm text-[#F2EDE4] placeholder:text-[#8E887F]"
                    />
                    <input
                      type="text"
                      placeholder="Nick / Apelido"
                      value={newPlayerNick}
                      onChange={(e) => setNewPlayerNick(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#1B1B26] border border-[#272735] text-sm text-[#F2EDE4] placeholder:text-[#8E887F]"
                    />
                    <div className="space-y-2 pt-2 border-t border-[#272735]">
                      <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#B8B3A8]">
                        Decks ({activeTournament.config.maxDecksPerPlayer}){' '}
                        {activeTournament.config.requireDeck ? '* Obrigatório' : '(Opcional)'}
                      </p>
                      {newPlayerDecks.map((deck, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-[#1B1B26] border border-[#272735] space-y-2">
                          <select
                            value={deck.leader}
                            onChange={(e) => {
                              const copy = [...newPlayerDecks];
                              copy[idx].leader = e.target.value;
                              setNewPlayerDecks(copy);
                            }}
                            className="w-full px-2 py-1.5 rounded bg-[#12121A] border border-[#3A3A4D] text-xs text-[#F2EDE4]"
                          >
                            {OPTCG_LEADERS.map((l) => (
                              <option key={l.name} value={l.name}>
                                {l.name} ({l.color})
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Código da lista (opcional)"
                            value={deck.code}
                            onChange={(e) => {
                              const copy = [...newPlayerDecks];
                              copy[idx].code = e.target.value;
                              setNewPlayerDecks(copy);
                            }}
                            className="w-full px-2 py-1.5 rounded bg-[#12121A] border border-[#3A3A4D] text-xs text-[#F2EDE4] placeholder:text-[#8E887F]"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-md bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider transition-colors"
                    >
                      Adicionar Jogador
                    </button>
                  </form>

                  {activeTournament.status === 'registration' && (
                    <button
                      onClick={handleStartTournament}
                      className="w-full py-3 rounded-md bg-[#3DDC97] hover:opacity-90 text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-opacity"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Iniciar Torneio
                    </button>
                  )}
                </div>

                <div className="lg:col-span-2 p-5 rounded-xl bg-[#12121A] border border-[#272735]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#F2EDE4]">
                      Participantes ({activeTournament.players.length})
                    </h2>
                    <button
                      onClick={() => setRevealDecksOverride((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#1B1B26] border border-[#272735] font-mono-tech text-[11px] uppercase tracking-wider text-[#B8B3A8] hover:text-[#F2EDE4]"
                    >
                      {areDecksVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {areDecksVisible ? 'Ocultar Decks' : 'Revelar Decks'}
                    </button>
                  </div>

                  {activeTournament.players.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#3A3A4D] rounded-lg text-[#8E887F] font-mono-tech text-xs uppercase tracking-wider">
                      Nenhum jogador registrado. Adicione ao lado ou clique em Demo (10).
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#272735] font-mono-tech text-[11px] uppercase tracking-wider text-[#8E887F]">
                            <th className="py-2.5 px-2">Jogador</th>
                            <th className="py-2.5 px-2">Deck</th>
                            <th className="py-2.5 px-2 text-center">Check-in</th>
                            <th className="py-2.5 px-2 text-right">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#272735]">
                          {activeTournament.players.map((p) => (
                            <tr key={p.id} className="hover:bg-[#1B1B26]/60">
                              <td className="py-3 px-2">
                                <p className="font-semibold text-[#F2EDE4]">{p.nick}</p>
                                <p className="text-xs text-[#8E887F]">{p.name}</p>
                              </td>
                              <td className="py-3 px-2">
                                {p.decks.length > 0 ? (
                                  areDecksVisible ? (
                                    p.decks.map((d, i) => (
                                      <span
                                        key={i}
                                        className="inline-block mr-1 px-2 py-0.5 rounded bg-[#1B1B26] border border-[#3A3A4D] text-[#F2EDE4] text-[11px] font-mono-tech"
                                      >
                                        {d.leader}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#3DDC97]/10 border border-[#3DDC97]/30 text-[#3DDC97] font-mono-tech text-[11px] uppercase">
                                      <Check className="w-3 h-3" /> OK (Oculto)
                                    </span>
                                  )
                                ) : (
                                  <span className="font-mono-tech text-[11px] uppercase text-[#FF4D5E]">Pendente</span>
                                )}
                              </td>
                              <td className="py-3 px-2 text-center">
                                <button
                                  onClick={() =>
                                    updateActiveTournament((t) => ({
                                      ...t,
                                      players: t.players.map((pl) =>
                                        pl.id === p.id ? { ...pl, checkedIn: !pl.checkedIn } : pl
                                      )
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded font-mono-tech text-[10px] uppercase tracking-wider font-bold border ${
                                    p.checkedIn
                                      ? 'bg-[#3DDC97]/10 border-[#3DDC97]/40 text-[#3DDC97]'
                                      : 'bg-[#1B1B26] border-[#272735] text-[#8E887F]'
                                  }`}
                                >
                                  {p.checkedIn ? 'OK' : 'AUSENTE'}
                                </button>
                              </td>
                              <td className="py-3 px-2 text-right">
                                <button
                                  disabled={activeTournament.status !== 'registration'}
                                  onClick={() =>
                                    updateActiveTournament((t) => ({
                                      ...t,
                                      players: t.players.filter((pl) => pl.id !== p.id)
                                    }))
                                  }
                                  className="p-1.5 text-[#8E887F] hover:text-[#FF4D5E] disabled:opacity-30"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {manageTab === 'rounds' && (
              <div className="space-y-5">
                {activeTournament.rounds.length === 0 ? (
                  <div className="p-12 rounded-xl bg-[#12121A] border border-[#272735] text-center font-mono-tech text-xs uppercase tracking-wider text-[#8E887F]">
                    Nenhuma rodada gerada ainda. Inicie o torneio na aba Jogadores &amp; Decks.
                  </div>
                ) : (
                  <>
                    {/* Barra de modo de visualização + ações */}
                    <div className="p-4 rounded-xl bg-[#12121A] border border-[#272735] flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex p-1 rounded-lg bg-[#1B1B26] border border-[#272735]">
                          <button
                            onClick={() => setReportViewMode('round')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono-tech text-xs font-bold uppercase tracking-wider transition-colors ${
                              reportViewMode === 'round'
                                ? 'bg-[#CC5500] text-[#0A0A0F]'
                                : 'text-[#B8B3A8] hover:text-[#F2EDE4]'
                            }`}
                          >
                            <Swords className="w-3.5 h-3.5" />
                            Por Rodada
                          </button>
                          <button
                            onClick={() => setReportViewMode('player')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono-tech text-xs font-bold uppercase tracking-wider transition-colors ${
                              reportViewMode === 'player'
                                ? 'bg-[#CC5500] text-[#0A0A0F]'
                                : 'text-[#B8B3A8] hover:text-[#F2EDE4]'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            Por Jogador
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          {activeTournament.status === 'running' && activeTournament.config.format === 'swiss' && (
                            <>
                              <span className="font-mono-tech text-xs uppercase tracking-wider text-[#B8B3A8]">
                                Invictos (X-0): <strong className="text-[#E87A33]">{undefeatedPlayers.length}</strong>
                              </span>
                              <button
                                onClick={handleNextSwissRound}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#CC5500] hover:bg-[#E87A33] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider"
                              >
                                {undefeatedPlayers.length <= 1 ? 'Finalizar Suíço' : 'Próxima Rodada'}
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {activeTournament.status === 'running' &&
                            activeTournament.config.format === 'round_robin_top8' &&
                            allMatchesReported && (
                              <button
                                onClick={handleCutToTop8}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#CC5500] hover:bg-[#E87A33] text-[#0A0A0F] font-mono-tech text-xs font-bold uppercase tracking-wider"
                              >
                                <Trophy className="w-4 h-4" />
                                Gerar Corte Top 8
                              </button>
                            )}
                        </div>
                      </div>

                      {reportViewMode === 'round' ? (
                        <div className="flex items-center gap-2 overflow-x-auto pt-3 border-t border-[#272735]">
                          {activeTournament.rounds.map((r, idx) => {
                            const done = r.matches.every((m) => Boolean(m.result));
                            return (
                              <button
                                key={r.number}
                                onClick={() =>
                                  updateActiveTournament((t) => ({ ...t, currentRoundIndex: idx }))
                                }
                                className={`px-3 py-1.5 rounded-md font-mono-tech text-xs font-bold uppercase tracking-wider border whitespace-nowrap ${
                                  activeTournament.currentRoundIndex === idx
                                    ? 'bg-[#CC5500] text-[#0A0A0F] border-[#CC5500]'
                                    : done
                                    ? 'bg-[#3DDC97]/10 text-[#3DDC97] border-[#3DDC97]/40'
                                    : 'bg-[#1B1B26] text-[#B8B3A8] border-[#272735]'
                                }`}
                              >
                                R{r.number} {done ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-3 pt-3 border-t border-[#272735]">
                          <div className="flex flex-col md:flex-row gap-3">
                            <div className="relative flex-1">
                              <Search className="w-4 h-4 text-[#8E887F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                placeholder="Buscar jogador por nick ou nome..."
                                value={reportPlayerSearch}
                                onChange={(e) => setReportPlayerSearch(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#1B1B26] border border-[#3A3A4D] text-sm text-[#F2EDE4] placeholder:text-[#8E887F]"
                              />
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <select
                                value={selectedReportPlayerId}
                                onChange={(e) => setSelectedReportPlayerId(e.target.value)}
                                className="sm:w-56 px-3 py-2 rounded-lg bg-[#1B1B26] border border-[#CC5500]/60 text-sm text-[#F2EDE4]"
                                title="Jogador 1"
                              >
                                {activeTournament.players.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    J1: {p.nick}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={selectedReportOpponentId}
                                onChange={(e) => setSelectedReportOpponentId(e.target.value)}
                                className="sm:w-56 px-3 py-2 rounded-lg bg-[#1B1B26] border border-[#3A3A4D] text-sm text-[#F2EDE4]"
                                title="Oponente (Jogador 2)"
                              >
                                <option value="">VS: Todos os oponentes</option>
                                {activeTournament.players
                                  .filter((p) => String(p.id) !== String(selectedReportPlayerId || activeTournament.players[0]?.id || ''))
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      VS: {p.nick}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {activeTournament.players
                              .filter((p) => {
                                const q = reportPlayerSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  p.nick.toLowerCase().includes(q) ||
                                  p.name.toLowerCase().includes(q)
                                );
                              })
                              .map((p) => {
                                const pid = String(p.id);
                                const isSelected = pid === String(selectedReportPlayerId || activeTournament.players[0]?.id || '');
                                const pendingCount = activeTournament.rounds.reduce(
                                  (acc, r) =>
                                    acc +
                                    r.matches.filter(
                                      (m) =>
                                        !m.isBye &&
                                        !m.result &&
                                        (String(m.p1Id) === pid || (m.p2Id && String(m.p2Id) === pid))
                                    ).length,
                                  0
                                );
                                return (
                                  <button
                                    key={p.id}
                                    onClick={() => setSelectedReportPlayerId(pid)}
                                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md font-mono-tech text-xs whitespace-nowrap border transition-colors ${
                                      isSelected
                                        ? 'bg-[#CC5500] text-[#0A0A0F] border-[#CC5500] font-bold'
                                        : 'bg-[#1B1B26] text-[#F2EDE4] border-[#272735] hover:border-[#CC5500]/60'
                                    }`}
                                  >
                                    <span>{p.nick}</span>
                                    {pendingCount > 0 && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                          isSelected
                                            ? 'bg-[#0A0A0F]/20 text-[#0A0A0F]'
                                            : 'bg-[#5C2700] text-[#FF9A5C]'
                                        }`}
                                      >
                                        {pendingCount}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>

                    {reportViewMode === 'round' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {activeTournament.rounds[activeTournament.currentRoundIndex]?.matches.map((m) => {
                          const p1 = getPlayer(m.p1Id);
                          const p2 = m.p2Id ? getPlayer(m.p2Id) : null;
                          return (
                            <div
                              key={m.id}
                              className="p-4 rounded-xl bg-[#12121A] border border-[#272735] space-y-3"
                            >
                              <div className="flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-wider">
                                <span className="text-[#E87A33] font-bold">
                                  {m.isBye ? 'BYE AUTOMÁTICO' : `MESA ${m.table}`}
                                </span>
                                {m.result && <span className="text-[#3DDC97]">REPORTADO ✓</span>}
                              </div>
                              <div className="grid grid-cols-3 items-center gap-2 text-center">
                                <div
                                  className={`p-2.5 rounded-lg border ${
                                    m.result === 'p1'
                                      ? 'bg-[#3DDC97]/10 border-[#3DDC97]'
                                      : 'bg-[#1B1B26] border-[#272735]'
                                  }`}
                                >
                                  <p className="font-bold text-sm text-[#F2EDE4] truncate">{p1?.nick || '---'}</p>
                                </div>
                                <div className="font-mono-tech text-xs text-[#8E887F] font-bold">VS</div>
                                <div
                                  className={`p-2.5 rounded-lg border ${
                                    m.result === 'p2'
                                      ? 'bg-[#3DDC97]/10 border-[#3DDC97]'
                                      : 'bg-[#1B1B26] border-[#272735]'
                                  }`}
                                >
                                  <p className="font-bold text-sm text-[#F2EDE4] truncate">
                                    {m.isBye ? 'BYE (3 PTS)' : p2?.nick || '---'}
                                  </p>
                                </div>
                              </div>
                              {!m.isBye && (
                                <div className="grid grid-cols-3 gap-2 font-mono-tech text-[11px] uppercase tracking-wider font-bold">
                                  <button
                                    onClick={() => reportMatchResult(activeTournament.currentRoundIndex, m.id, 'p1')}
                                    className={`py-2 rounded-md border transition-colors ${
                                      m.result === 'p1'
                                        ? 'bg-[#3DDC97] text-[#0A0A0F] border-[#3DDC97]'
                                        : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#3DDC97]'
                                    }`}
                                  >
                                    Vitória P1
                                  </button>
                                  <button
                                    onClick={() => reportMatchResult(activeTournament.currentRoundIndex, m.id, 'draw')}
                                    className={`py-2 rounded-md border transition-colors ${
                                      m.result === 'draw'
                                        ? 'bg-[#E87A33] text-[#0A0A0F] border-[#E87A33]'
                                        : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#E87A33]'
                                    }`}
                                  >
                                    Empate
                                  </button>
                                  <button
                                    onClick={() => reportMatchResult(activeTournament.currentRoundIndex, m.id, 'p2')}
                                    className={`py-2 rounded-md border transition-colors ${
                                      m.result === 'p2'
                                        ? 'bg-[#3DDC97] text-[#0A0A0F] border-[#3DDC97]'
                                        : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#3DDC97]'
                                    }`}
                                  >
                                    Vitória P2
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      (() => {
                        const targetId = String(selectedReportPlayerId || activeTournament.players[0]?.id || '');
                        const selectedPlayer = activeTournament.players.find((p) => String(p.id) === targetId);
                        const standingIdx = standings.findIndex((s) => String(s.id) === targetId);
                        const selectedStanding = standingIdx >= 0 ? standings[standingIdx] : null;

                        const oppId = selectedReportOpponentId ? String(selectedReportOpponentId) : '';
                        const selectedOpponent = oppId
                          ? activeTournament.players.find((p) => String(p.id) === oppId)
                          : null;

                        const allPlayerMatches = activeTournament.rounds.flatMap((r, rIdx) =>
                          r.matches
                            .filter((m) => {
                              const hasP1 = String(m.p1Id) === targetId || (m.p2Id && String(m.p2Id) === targetId);
                              if (!hasP1) return false;
                              if (!oppId) return true;
                              return String(m.p1Id) === oppId || (m.p2Id && String(m.p2Id) === oppId);
                            })
                            .map((m) => ({ match: m, roundNumber: r.number, roundIndex: rIdx }))
                        );

                        const pendingTotal = allPlayerMatches.filter(({ match: m }) => !m.isBye && !m.result).length;
                        const doneTotal = allPlayerMatches.filter(({ match: m }) => Boolean(m.result)).length;

                        const filteredMatches = allPlayerMatches.filter(({ match: m }) => {
                          if (reportMatchFilter === 'pending') return !m.isBye && !m.result;
                          if (reportMatchFilter === 'done') return Boolean(m.result);
                          return true;
                        });

                        return (
                          <div className="space-y-4">
                            {selectedPlayer && (
                              <div className="p-4 rounded-xl bg-[#12121A] border border-[#CC5500]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-11 h-11 rounded-lg bg-[#5C2700]/60 border border-[#CC5500] flex items-center justify-center font-mono-tech font-bold text-sm text-[#FF9A5C]">
                                    {standingIdx >= 0 ? `${standingIdx + 1}º` : '--'}
                                  </div>
                                  <div>
                                    <h3 className="text-lg font-bold text-[#F2EDE4] leading-tight flex flex-wrap items-center gap-2">
                                      <span>{selectedPlayer.nick}</span>
                                      {selectedOpponent ? (
                                        <>
                                          <span className="font-mono-tech text-xs text-[#CC5500]">VS</span>
                                          <span className="text-[#FF9A5C]">{selectedOpponent.nick}</span>
                                          <button
                                            onClick={() => setSelectedReportOpponentId('')}
                                            className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#1B1B26] border border-[#3A3A4D] text-[#B8B3A8] hover:text-[#F2EDE4] hover:border-[#CC5500]"
                                          >
                                            Limpar VS ×
                                          </button>
                                        </>
                                      ) : (
                                        <span className="text-xs font-normal text-[#8E887F]">({selectedPlayer.name})</span>
                                      )}
                                    </h3>
                                    <p className="font-mono-tech text-xs text-[#B8B3A8]">
                                      {selectedStanding
                                        ? `${selectedStanding.points} PTS  •  ${selectedStanding.wins}V - ${selectedStanding.draws}E - ${selectedStanding.losses}D`
                                        : '0 PTS  •  0V - 0E - 0D'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider">
                                  {[
                                    { id: 'all', label: `Todas (${allPlayerMatches.length})` },
                                    { id: 'pending', label: `Pendentes (${pendingTotal})` },
                                    { id: 'done', label: `Reportadas (${doneTotal})` }
                                  ].map((f) => (
                                    <button
                                      key={f.id}
                                      onClick={() => setReportMatchFilter(f.id)}
                                      className={`px-3 py-1.5 rounded-md border font-bold transition-colors ${
                                        reportMatchFilter === f.id
                                          ? 'bg-[#CC5500] text-[#0A0A0F] border-[#CC5500]'
                                          : 'bg-[#1B1B26] text-[#B8B3A8] border-[#272735] hover:border-[#3A3A4D]'
                                      }`}
                                    >
                                      {f.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {filteredMatches.length === 0 ? (
                              <div className="p-10 rounded-xl bg-[#12121A] border border-dashed border-[#3A3A4D] text-center font-mono-tech text-xs uppercase tracking-wider text-[#8E887F]">
                                {allPlayerMatches.length === 0
                                  ? selectedOpponent
                                    ? `Nenhuma partida entre ${selectedPlayer?.nick || 'J1'} e ${selectedOpponent.nick} nas rodadas geradas.`
                                    : 'Nenhuma partida encontrada para este jogador nas rodadas geradas.'
                                  : 'Nenhuma partida neste filtro.'}
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredMatches.map(({ match: m, roundNumber, roundIndex }) => {
                                  const p1 = getPlayer(m.p1Id);
                                  const p2 = m.p2Id ? getPlayer(m.p2Id) : null;
                                  const isP1Selected = String(m.p1Id) === targetId;
                                  const isP2Selected = m.p2Id && String(m.p2Id) === targetId;
                                  return (
                                    <div
                                      key={`${roundIndex}-${m.id}`}
                                      className={`p-4 rounded-xl bg-[#12121A] border space-y-3 ${
                                        m.result ? 'border-[#3DDC97]/40' : 'border-[#272735]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-wider">
                                        <span className="text-[#E87A33] font-bold">
                                          RODADA {roundNumber} • {m.isBye ? 'BYE AUTOMÁTICO' : `MESA ${m.table}`}
                                        </span>
                                        {m.result ? (
                                          <span className="text-[#3DDC97]">REPORTADO ✓</span>
                                        ) : (
                                          <span className="px-1.5 py-0.5 rounded bg-[#5C2700]/50 text-[#FF9A5C]">PENDENTE</span>
                                        )}
                                      </div>
                                      <div className="grid grid-cols-3 items-center gap-2 text-center">
                                        <div
                                          className={`p-2.5 rounded-lg border ${
                                            m.result === 'p1'
                                              ? 'bg-[#3DDC97]/15 border-[#3DDC97]'
                                              : isP1Selected
                                              ? 'bg-[#5C2700]/20 border-[#CC5500]/60'
                                              : 'bg-[#1B1B26] border-[#272735]'
                                          }`}
                                        >
                                          <p className="font-bold text-sm text-[#F2EDE4] truncate">{p1?.nick || '---'}</p>
                                          {isP1Selected && (
                                            <p className="font-mono-tech text-[9px] uppercase text-[#FF9A5C] mt-0.5">Selecionado</p>
                                          )}
                                        </div>
                                        <div className="font-mono-tech text-xs text-[#8E887F] font-bold">VS</div>
                                        <div
                                          className={`p-2.5 rounded-lg border ${
                                            m.result === 'p2'
                                              ? 'bg-[#3DDC97]/15 border-[#3DDC97]'
                                              : isP2Selected
                                              ? 'bg-[#5C2700]/20 border-[#CC5500]/60'
                                              : 'bg-[#1B1B26] border-[#272735]'
                                          }`}
                                        >
                                          <p className="font-bold text-sm text-[#F2EDE4] truncate">
                                            {m.isBye ? 'BYE (3 PTS)' : p2?.nick || '---'}
                                          </p>
                                          {isP2Selected && !m.isBye && (
                                            <p className="font-mono-tech text-[9px] uppercase text-[#FF9A5C] mt-0.5">Selecionado</p>
                                          )}
                                        </div>
                                      </div>
                                      {!m.isBye && (
                                        <div className="grid grid-cols-3 gap-2 font-mono-tech text-[11px] uppercase tracking-wider font-bold">
                                          <button
                                            onClick={() => reportMatchResult(roundIndex, m.id, 'p1')}
                                            className={`py-2 px-1 rounded-md border transition-colors truncate ${
                                              m.result === 'p1'
                                                ? 'bg-[#3DDC97] text-[#0A0A0F] border-[#3DDC97]'
                                                : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#3DDC97]'
                                            }`}
                                          >
                                            {p1?.nick ? `V. ${p1.nick}` : 'Vitória P1'}
                                          </button>
                                          <button
                                            onClick={() => reportMatchResult(roundIndex, m.id, 'draw')}
                                            className={`py-2 rounded-md border transition-colors ${
                                              m.result === 'draw'
                                                ? 'bg-[#E87A33] text-[#0A0A0F] border-[#E87A33]'
                                                : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#E87A33]'
                                            }`}
                                          >
                                            Empate
                                          </button>
                                          <button
                                            onClick={() => reportMatchResult(roundIndex, m.id, 'p2')}
                                            className={`py-2 px-1 rounded-md border transition-colors truncate ${
                                              m.result === 'p2'
                                                ? 'bg-[#3DDC97] text-[#0A0A0F] border-[#3DDC97]'
                                                : 'bg-[#1B1B26] border-[#272735] text-[#B8B3A8] hover:border-[#3DDC97]'
                                            }`}
                                          >
                                            {p2?.nick ? `V. ${p2.nick}` : 'Vitória P2'}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </>
                )}
              </div>
            )}

            {manageTab === 'standings' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33]">
                      Classificação Geral ({standings.length} jogadores)
                    </h2>
                  </div>
                  <button
                    onClick={handleShareStandingsImage}
                    disabled={standings.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md font-mono-tech text-xs font-bold uppercase tracking-wider bg-[#CC5500] hover:bg-[#E87A33] active:bg-[#A84600] text-[#0A0A0F] transition-colors disabled:opacity-40"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Compartilhar Tabela (Imagem)
                  </button>
                </div>
                <div className="p-5 rounded-xl bg-[#12121A] border border-[#272735] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#272735] font-mono-tech text-[11px] uppercase tracking-wider text-[#8E887F]">
                      <th className="py-3 px-3">POS</th>
                      <th className="py-3 px-3">JOGADOR</th>
                      <th className="py-3 px-3 text-center">PTS</th>
                      <th className="py-3 px-3 text-center">JOGOS (J / F)</th>
                      <th className="py-3 px-3 text-center">V - E - D</th>
                      <th className="py-3 px-3 text-center">OMW%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#272735]">
                    {standings.map((s, idx) => {
                      const isTop8 = idx < 8 && activeTournament.config.format === 'round_robin_top8';
                      const isUndefeated = s.losses === 0 && s.draws === 0 && s.wins > 0;
                      return (
                        <tr key={s.id} className={isTop8 ? 'bg-[#5C2700]/15' : ''}>
                          <td className="py-3 px-3 font-mono-tech font-bold">
                            <span
                              className={`inline-flex w-7 h-7 items-center justify-center rounded-md text-xs ${
                                idx === 0
                                  ? 'bg-[#CC5500] text-[#0A0A0F]'
                                  : 'bg-[#1B1B26] text-[#F2EDE4] border border-[#272735]'
                              }`}
                            >
                              {idx + 1}º
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-[#F2EDE4] flex flex-wrap items-center gap-2">
                              {s.nick}
                              {isTop8 && (
                                <span className="font-mono-tech text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#5C2700]/60 text-[#FF9A5C] border border-[#CC5500]/50">
                                  TOP 8
                                </span>
                              )}
                              {isUndefeated && (
                                <span className="font-mono-tech text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#3DDC97]/15 text-[#3DDC97] border border-[#3DDC97]/40">
                                  X-0
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#8E887F]">{s.name}</p>
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tech font-bold text-[#E87A33] text-base">
                            {s.points}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tech text-xs">
                            <span className="text-[#3DDC97] font-bold">{s.played}</span>
                            <span className="text-[#8E887F]"> / </span>
                            <span className={s.remaining > 0 ? 'text-[#FF9A5C] font-bold' : 'text-[#8E887F]'}>
                              {s.remaining}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tech text-[#B8B3A8]">
                            {s.wins} - {s.draws} - {s.losses}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tech text-[#F2EDE4]">
                            {(s.omwPct * 100).toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            )}

            {manageTab === 'bracket' && (
              <div className="p-6 rounded-xl bg-[#12121A] border border-[#272735] overflow-x-auto">
                {!activeTournament.top8Bracket ? (
                  <div className="py-12 text-center font-mono-tech text-xs uppercase tracking-wider text-[#8E887F] border border-dashed border-[#3A3A4D] rounded-lg">
                    O chaveamento aparecerá aqui ao iniciar um Mata-mata ou gerar o Corte para Top 8.
                  </div>
                ) : (
                  <div className="flex gap-8 min-w-[780px] items-stretch pb-2">
                    {activeTournament.top8Bracket.map((roundMatches, rIdx) => (
                      <div key={rIdx} className="flex-1 flex flex-col justify-around gap-4">
                        <h3 className="text-center font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E87A33]">
                          {rIdx === activeTournament.top8Bracket.length - 1
                            ? 'FINAL'
                            : rIdx === activeTournament.top8Bracket.length - 2
                            ? 'SEMIFINAIS'
                            : 'QUARTAS / FASE INICIAL'}
                        </h3>
                        {roundMatches.map((m, mIdx) => {
                          const p1 = m.p1Id ? getPlayer(m.p1Id) : null;
                          const p2 = m.p2Id ? getPlayer(m.p2Id) : null;
                          return (
                            <div
                              key={m.id}
                              className="p-3 rounded-lg bg-[#1B1B26] border border-[#272735] space-y-2"
                            >
                              <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8E887F]">
                                {m.label}
                              </p>
                              <button
                                disabled={!p1}
                                onClick={() => handleBracketWinner(rIdx, mIdx, p1?.id)}
                                className={`w-full px-3 py-2 rounded-md text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                                  m.winnerId === p1?.id && p1
                                    ? 'bg-[#3DDC97] text-[#0A0A0F]'
                                    : 'bg-[#12121A] text-[#F2EDE4] border border-[#272735] hover:border-[#CC5500]'
                                }`}
                              >
                                <span className="truncate">{p1 ? p1.nick : 'Aguardando...'}</span>
                                {m.winnerId === p1?.id && p1 && <Check className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                disabled={!p2}
                                onClick={() => handleBracketWinner(rIdx, mIdx, p2?.id)}
                                className={`w-full px-3 py-2 rounded-md text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                                  m.winnerId === p2?.id && p2
                                    ? 'bg-[#3DDC97] text-[#0A0A0F]'
                                    : 'bg-[#12121A] text-[#F2EDE4] border border-[#272735] hover:border-[#CC5500]'
                                }`}
                              >
                                <span className="truncate">{p2 ? p2.nick : 'BYE / Aguardando'}</span>
                                {m.winnerId === p2?.id && p2 && <Check className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
