import { GlobalState } from './types';

export const INITIAL_STATE: GlobalState = {
  disciplines: [
    {
      id: 'farmacia',
      name: 'Farmácia',
      color: '#FBC02D', // yellow-400
      weeklyGoalHours: 5,
      monthlyGoalHours: 20,
      status: 'Cursando',
      topics: [
        { id: 'f-1', name: 'Farmacocinética e Absorção', completed: true },
        { id: 'f-2', name: 'Formas Farmacêuticas Líquidas', completed: false },
        { id: 'f-3', name: 'Estabilidade de Medicamentos', completed: false }
      ]
    },
    {
      id: 'anatomia',
      name: 'Anatomia',
      color: '#39FF14', // neon-green
      weeklyGoalHours: 10,
      monthlyGoalHours: 40,
      status: 'Cursando',
      topics: [
        { id: 'a-1', name: 'Sistema Cardiovascular', completed: true },
        { id: 'a-2', name: 'Aparelho Locomotor', completed: true },
        { id: 'a-3', name: 'Neuroanatomia Funcional', completed: false }
      ]
    },
    {
      id: 'histologia',
      name: 'Histologia',
      color: '#EC4899', // pink-500
      weeklyGoalHours: 6,
      monthlyGoalHours: 24,
      status: 'Cursando',
      topics: [
        { id: 'h-1', name: 'Glândulas Anexas', completed: false },
        { id: 'h-2', name: 'Tecido Conjuntivo de Sustentação', completed: false }
      ]
    },
    {
      id: 'fisiologia',
      name: 'Fisiologia',
      color: '#3B82F6', // blue-500
      weeklyGoalHours: 8,
      monthlyGoalHours: 32,
      status: 'Cursando',
      topics: [
        { id: 'fis-1', name: 'Fisiologia Cardíaca Básica', completed: true },
        { id: 'fis-2', name: 'Regulação de Osmolaridade Renal', completed: false }
      ]
    },
    {
      id: 'farmacologia',
      name: 'Farmacologia',
      color: '#F97316', // orange-500
      weeklyGoalHours: 4,
      monthlyGoalHours: 16,
      status: 'Cursando',
      topics: [
        { id: 'farm-1', name: 'Interações Medicamentais', completed: true }
      ]
    }
  ],
  sessions: [
    // Matches: Farmácia (60min) on 17/05, Resumo 100%, Assertividade/Questions if logged
    {
      id: 'sess-1',
      disciplineId: 'farmacia',
      subtheme: 'Farmacocinética e Absorção',
      durationMin: 60,
      date: '2026-05-17',
      type: 'Resumo',
      hadQuestions: true,
      questionsTotal: 10,
      questionsCorrect: 10 // 100%
    },
    // Matches: Anatomia (7h 50min = 470 min total)
    // Videoaula 45% (211m), PDF 13% (61m), Revisão 42% (198m). Assertividade 88%
    {
      id: 'sess-2',
      disciplineId: 'anatomia',
      subtheme: 'Sistema Cardiovascular',
      durationMin: 211,
      date: '2026-05-18',
      type: 'Videoaula',
      hadQuestions: true,
      questionsTotal: 40,
      questionsCorrect: 35
    },
    {
      id: 'sess-3',
      disciplineId: 'anatomia',
      subtheme: 'Aparelho Locomotor',
      durationMin: 61,
      date: '2026-05-19',
      type: 'Leitura PDF',
      hadQuestions: false,
      questionsTotal: 0,
      questionsCorrect: 0
    },
    {
      id: 'sess-4',
      disciplineId: 'anatomia',
      subtheme: 'Neuroanatomia Funcional',
      durationMin: 198,
      date: '2026-05-20',
      type: 'Revisão',
      hadQuestions: true,
      questionsTotal: 30,
      questionsCorrect: 26
    },
    // Histologia: 4h 16min = 256 min total. Assertividade 72%. Videoaula 23% (59m), PDF 77% (197m)
    {
      id: 'sess-5',
      disciplineId: 'histologia',
      subtheme: 'Glândulas Anexas',
      durationMin: 59,
      date: '2020-05-21',
      type: 'Videoaula',
      hadQuestions: true,
      questionsTotal: 15,
      questionsCorrect: 12
    },
    {
      id: 'sess-6',
      disciplineId: 'histologia',
      subtheme: 'Tecido Conjuntivo de Sustentação',
      durationMin: 197,
      date: '2026-05-22',
      type: 'Leitura PDF',
      hadQuestions: true,
      questionsTotal: 25,
      questionsCorrect: 17
    },
    // Fisiologia: 2h 56min = 176 min. Assertividade 65%. Videoaula 57% (100m), Revisão 43% (76m)
    {
      id: 'sess-7',
      disciplineId: 'fisiologia',
      subtheme: 'Fisiologia Cardíaca Básica',
      durationMin: 100,
      date: '2026-05-24',
      type: 'Videoaula',
      hadQuestions: true,
      questionsTotal: 20,
      questionsCorrect: 14
    },
    {
      id: 'sess-8',
      disciplineId: 'fisiologia',
      subtheme: 'Regulação de Osmolaridade Renal',
      durationMin: 76,
      date: '2026-05-25',
      type: 'Revisão',
      hadQuestions: true,
      questionsTotal: 20,
      questionsCorrect: 12
    },
    // Farmacologia: 1h 02min = 62 min. Assertividade 88%. Videoaula 98% (60m), Resumo 2% (2m)
    {
      id: 'sess-9',
      disciplineId: 'farmacologia',
      subtheme: 'Interações Medicamentais',
      durationMin: 60,
      date: '2026-05-24',
      type: 'Videoaula',
      hadQuestions: true,
      questionsTotal: 30,
      questionsCorrect: 27
    },
    {
      id: 'sess-10',
      disciplineId: 'farmacologia',
      subtheme: 'Interações Medicamentais',
      durationMin: 2,
      date: '2026-05-25',
      type: 'Resumo',
      hadQuestions: false,
      questionsTotal: 0,
      questionsCorrect: 0
    }
  ],
  simulados: [
    {
      id: 'sim-1',
      name: 'Glândulas',
      discipline: 'Histologia',
      score: 75,
      totalQuestions: 80,
      correctAnswers: 75,
      date: '2026-10-12'
    },
    {
      id: 'sim-2',
      name: 'Glândulas anexas',
      discipline: 'Histologia',
      score: 68,
      totalQuestions: 80,
      correctAnswers: 68,
      date: '2026-10-10'
    },
    {
      id: 'sim-3',
      name: 'Termodinâmica Avançada',
      discipline: 'Fisiologia',
      score: 42,
      totalQuestions: 50,
      correctAnswers: 42,
      date: '2026-10-08'
    }
  ],
  events: [
    {
      id: 'evt-1',
      title: 'Simulado Geral',
      date: '2026-05-28',
      time: '14:00',
      type: 'simulado'
    },
    {
      id: 'evt-2',
      title: 'Prova Anatomia',
      date: '2026-05-30',
      time: '08:30',
      type: 'prova'
    }
  ],
  streak: 3,
  recordStreak: 7,
  flashcards: [
    { id: 'fcard-1', title: 'Fisiologia Cardíaca', dueDate: 'Amanhã' }
  ]
};
