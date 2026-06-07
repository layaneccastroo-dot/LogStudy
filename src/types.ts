export interface Topic {
  id: string;
  name: string;
  completed: boolean;
}

export interface Discipline {
  id: string;
  name: string;
  color: string; // Hex color like #FFD700
  topics: Topic[];
  weeklyGoalHours: number;
  monthlyGoalHours: number;
  status?: 'Cursando' | 'Aprovada';
}

export type StudyType = 'Videoaula' | 'Leitura PDF' | 'Resumo' | 'Revisão' | 'Simulado';

export interface StudySession {
  id: string;
  disciplineId: string;
  subtheme?: string;
  durationMin: number;
  date: string; // YYYY-MM-DD
  type: StudyType;
  hadQuestions: boolean;
  questionsTotal: number;
  questionsCorrect: number;
  tempo_total?: number;
  tempo_questoes?: number;
  materia_id?: string;
}

export interface Simulado {
  id: string;
  name: string;
  discipline: string;
  score: number; // calculated if not specified, or raw note like 0.0-10.0
  totalQuestions: number;
  correctAnswers: number;
  date: string; // YYYY-MM-DD
  tempo_dedicado?: number; // em minutos
}

export interface AgendaEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: 'simulado' | 'prova' | 'outro';
  materia_id?: string;
  materia_nome?: string;
}

export interface Flashcard {
  id: string;
  title: string;
  dueDate: string; // "Amanhã", "Hoje", "28 de Maio", etc.
}

export interface GlobalState {
  disciplines: Discipline[];
  sessions: StudySession[];
  simulados: Simulado[];
  events: AgendaEvent[];
  streak: number; // Ofensiva atual
  recordStreak: number; // Recorde
  flashcards: Flashcard[];
}
