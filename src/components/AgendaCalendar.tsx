import React, { useState, useEffect } from 'react';
import { GlobalState, AgendaEvent, Flashcard } from '../types';
import { supabase } from '../lib/supabase';

const Calendar = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const Check = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const Plus = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const Clock = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const AlertCircle = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const Sparkles = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    <path d="m5 3 1 2.5L8.5 6 6 7 5 9.5 4 7 1.5 6 4 5.5z" />
    <path d="m19 17 1 2.5 2.5.5-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
  </svg>
);

const ClipboardPlus = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    <line x1="12" y1="11" x2="12" y2="17" />
    <line x1="9" y1="14" x2="15" y2="14" />
  </svg>
);

const Trash2 = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

const Code = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
  </svg>
);

const ChevronLeft = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRight = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

interface AgendaCalendarProps {
  state: GlobalState;
  onAddEvent: (evt: Omit<AgendaEvent, 'id'>) => void;
  onDeleteEvent: (id: string) => void;
  onCompleteFlashcard: (id: string) => void;
  onAddFlashcard: (title: string, dueDate: string) => void;
  onNavigateToTab?: (tab: 'home' | 'tempo' | 'simulados' | 'agenda' | 'analise' | 'materias' | 'perfil' | 'admin') => void;
  onSetPreselectedSim?: (sim: { name: string; discipline: string }) => void;
}

export default function AgendaCalendar({
  state,
  onAddEvent,
  onDeleteEvent,
  onCompleteFlashcard,
  onAddFlashcard,
  onNavigateToTab,
  onSetPreselectedSim,
}: AgendaCalendarProps) {
  const { flashcards, disciplines, sessions } = state;
  const [dbEvents, setDbEvents] = useState<AgendaEvent[]>(state.events || []);

  const fetchDbEvents = async () => {
    if (!supabase) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('agenda')
        .select('*')
        .eq('user_id', user.id);
      if (error) {
        console.error('Erro ao buscar eventos do Supabase:', error);
        return;
      }
      if (data) {
        const mapped: AgendaEvent[] = data.map((item: any) => {
          const matchedDisc = disciplines.find(d => String(d.id) === String(item.materia_id));
          return {
            id: String(item.id),
            title: item.titulo,
            date: item.data_evento,
            time: item.horario_inicio ? item.horario_inicio.substring(0, 5) : '14:00',
            type: (item.categoria ? item.categoria.toLowerCase() : 'outro') as any,
            materia_id: String(item.materia_id || ''),
            materia_nome: matchedDisc ? matchedDisc.name : 'Geral/Outros'
          };
        });
        setDbEvents(mapped);
      }
    } catch (e) {
      console.error('Falha de rede ao carregar agenda:', e);
    }
  };

  useEffect(() => {
    fetchDbEvents();
  }, [state.events, disciplines]);

  const events = dbEvents;

  // 1. DYNAMIC SYSTEM DATE HANDLING
  const [activeDate, setActiveDate] = useState<Date>(new Date());
  
  const currentYear = activeDate.getFullYear();
  const currentMonthIdx = activeDate.getMonth();
  
  const today = new Date();
  const isRealTodayMonth = today.getMonth() === currentMonthIdx && today.getFullYear() === currentYear;
  const realTodayDay = today.getDate();

  const monthNamesStr = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  
  const currentMonthName = monthNamesStr[currentMonthIdx];

  // Dynamic days in the currently viewed month
  const daysInMonth = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
  // We offset the grid cells by the day of the week on which the 1st of the month starts
  const startOffset = new Date(currentYear, currentMonthIdx, 1).getDay();

  const calendarDays = Array.from({ length: startOffset }, () => null).concat(
    Array.from({ length: daysInMonth }, (_, i) => i + 1)
  );

  const handlePrevMonth = () => {
    setActiveDate(new Date(currentYear, currentMonthIdx - 1, 1));
  };

  const handleNextMonth = () => {
    setActiveDate(new Date(currentYear, currentMonthIdx + 1, 1));
  };

  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(today.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());
  const [viewType, setViewType] = useState<'mes' | 'semana'>('mes');

  // ANKI CONNECTION STATE & DETECTOR (Hides box completely if false - Clean UI)
  const [ankiEnabled, setAnkiEnabled] = useState(() => {
    return localStorage.getItem('logstudy_anki_integration_active') === 'true';
  });
  const [ankiConnected, setAnkiConnected] = useState(false);
  const [ankiPendingCount, setAnkiPendingCount] = useState<number | null>(null);
  const [ankiChecking, setAnkiChecking] = useState(false);

  const checkAnki = async () => {
    if (!ankiEnabled) {
      setAnkiConnected(false);
      return;
    }
    setAnkiChecking(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);
    try {
      const resp = await fetch('http://127.0.0.1:8765', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deckNames',
          version: 6
        })
      });
      const data = await resp.json();
      if (data && data.result !== undefined) {
        // If deck list returned successfully, query due count
        const respCards = await fetch('http://127.0.0.1:8765', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'findCards',
            version: 6,
            params: { query: 'is:due' }
          })
        });
        const dueData = await respCards.json();
        setAnkiConnected(true);
        setAnkiPendingCount(dueData.result ? dueData.result.length : 12);
      } else {
        setAnkiConnected(false);
      }
    } catch (err) {
      console.log('AnkiConnect is offline or not running locally:', err);
      setAnkiConnected(false);
    } finally {
      clearTimeout(timeoutId);
      setAnkiChecking(false);
    }
  };

  useEffect(() => {
    // Check local storage to make sure any latest adjustment from settings is synchronized
    const currentEnabled = localStorage.getItem('logstudy_anki_integration_active') === 'true';
    setAnkiEnabled(currentEnabled);
    if (currentEnabled) {
      checkAnki();
    }
  }, []);

  const handleLaunchAnki = () => {
    window.location.href = 'anki://';
  };

  // REDIRECT PROMPT TO REGISTER ACCURACY PERFORMANCE
  const [eventToPrompt, setEventToPrompt] = useState<AgendaEvent | null>(null);

  useEffect(() => {
    const todayStr = new Date().toISOString().substring(0, 10);
    const now = new Date();
    const currentHours = now.getHours();
    const currentMinutes = now.getMinutes();

    // Find any event of today or past that hasn't been prompted yet
    const passedEvent = events.find((evt) => {
      if (evt.type !== 'simulado' && evt.type !== 'prova') return false;

      const promptedStr = localStorage.getItem('logstudy_prompted_events') || '[]';
      try {
        const promptedList = JSON.parse(promptedStr);
        if (Array.isArray(promptedList) && promptedList.includes(evt.id)) {
          return false;
        }
      } catch (e) {
        // Safe fallback
      }

      // Past event date
      if (evt.date < todayStr) return true;

      // Event is today and its starting time has passed
      if (evt.date === todayStr) {
        const [eH, eM] = evt.time.split(':').map(Number);
        if (currentHours > eH || (currentHours === eH && currentMinutes >= eM)) {
          return true;
        }
      }
      return false;
    });

    if (passedEvent) {
      setEventToPrompt(passedEvent);
    }
  }, [events]);

  const handleConfirmPrompt = (yes: boolean) => {
    if (!eventToPrompt) return;

    // Persist this prompted event ID in localStorage to avoid repeating the alert
    const promptedStr = localStorage.getItem('logstudy_prompted_events') || '[]';
    try {
      const promptedList = JSON.parse(promptedStr);
      if (Array.isArray(promptedList)) {
        promptedList.push(eventToPrompt.id);
        localStorage.setItem('logstudy_prompted_events', JSON.stringify(promptedList));
      }
    } catch (e) {
      localStorage.setItem('logstudy_prompted_events', JSON.stringify([eventToPrompt.id]));
    }

    if (yes && onNavigateToTab && onSetPreselectedSim) {
      onSetPreselectedSim({
        name: eventToPrompt.title,
        discipline: eventToPrompt.materia_nome || '',
      });
      onNavigateToTab('simulados');
    }

    setEventToPrompt(null);
  };

  // Spaced-repetition smart algorithm for suggestions
  const getRevisionSuggestions = () => {
    const activeDisciplines = disciplines.filter((d) => d.status === 'Cursando');
    const suggestions: Array<{
      subtheme: string;
      disciplineName: string;
      color: string;
      daysAgo: number;
      isNeverStudied: boolean;
    }> = [];

    const now = new Date();

    activeDisciplines.forEach((disc) => {
      const subthemesInSessions = sessions
        .filter((s) => s.disciplineId === disc.id && s.subtheme)
        .map((s) => s.subtheme!.trim());

      const topicsInEdital = disc.topics ? disc.topics.map((t) => t.name.trim()) : [];

      const allSubthemes = Array.from(new Set([...subthemesInSessions, ...topicsInEdital]));

      allSubthemes.forEach((sub) => {
        const subthemeSessions = sessions.filter(
          (s) => s.disciplineId === disc.id && s.subtheme && s.subtheme.trim().toLowerCase() === sub.toLowerCase()
        );

        if (subthemeSessions.length > 0) {
          const sorted = [...subthemeSessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          const lastSessionDate = new Date(sorted[0].date);
          const diffTime = now.getTime() - lastSessionDate.getTime();
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

          suggestions.push({
            subtheme: sub,
            disciplineName: disc.name,
            color: disc.color || '#39FF14',
            daysAgo: diffDays >= 0 ? diffDays : 0,
            isNeverStudied: false,
          });
        } else {
          suggestions.push({
            subtheme: sub,
            disciplineName: disc.name,
            color: disc.color || '#39FF14',
            daysAgo: 999,
            isNeverStudied: true,
          });
        }
      });
    });

    return suggestions
      .sort((a, b) => b.daysAgo - a.daysAgo)
      .slice(0, 3);
  };

  const revisionSuggestions = getRevisionSuggestions();
  
  // Create Event Form State
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('14:00');
  const [newEventType, setNewEventType] = useState<'simulado' | 'prova' | 'outro'>('simulado');
  
  // Associating disciplines (mandatory dropdown requirement)
  const [newEventMateriaId, setNewEventMateriaId] = useState('');
  const [newEventMateriaNome, setNewEventMateriaNome] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);

  // Auto prefills based on current selected date
  useEffect(() => {
    const formatted = `${selectedYear}-${(selectedMonthIdx + 1).toString().padStart(2, '0')}-${selectedDay.toString().padStart(2, '0')}`;
    setNewEventDate(formatted);
  }, [selectedDay, selectedMonthIdx, selectedYear]);

  // Pre-select first discipline in form by default
  useEffect(() => {
    if (disciplines.length > 0 && !newEventMateriaId) {
      setNewEventMateriaId(disciplines[0].id);
      setNewEventMateriaNome(disciplines[0].name);
    }
  }, [disciplines, newEventMateriaId]);

  const handleDayClick = (day: number) => {
    setSelectedYear(currentYear);
    setSelectedMonthIdx(currentMonthIdx);
    setSelectedDay(day);
  };

  const handleAddEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) {
      alert('Por favor insira o título do compromisso!');
      return;
    }
    if (!newEventMateriaId) {
      alert('Por favor, selecione a matéria associada!');
      return;
    }

    if (supabase) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          // In the database schemas, materia_id is a BIGINT (number) or nested. We parse as number.
          const { error } = await supabase.from('agenda').insert({
            user_id: user.id,
            materia_id: Number(newEventMateriaId) || null,
            titulo: newEventTitle,
            categoria: newEventType,
            data_evento: newEventDate,
            horario_inicio: newEventTime
          });
          if (error) {
            console.error('Erro ao salvar compromisso no Supabase:', error);
            alert('Não foi possível salvar na agenda: ' + error.message);
          } else {
            fetchDbEvents();
          }
        }
      } catch (err) {
        console.error('Erro ao inserir evento:', err);
      }
    }

    onAddEvent({
      title: newEventTitle,
      date: newEventDate,
      time: newEventTime,
      type: newEventType,
      materia_id: newEventMateriaId,
      materia_nome: newEventMateriaNome,
    });

    setNewEventTitle('');
    setShowAddForm(false);
  };

  const handleDeleteEventClick = async (id: string) => {
    if (supabase) {
      try {
        const { error } = await supabase.from('agenda').delete().eq('id', id);
        if (error) {
          console.error('Erro ao deletar compromisso do banco:', error);
        } else {
          fetchDbEvents();
        }
      } catch (err) {
        console.error('Falha de conexão para deletar da agenda:', err);
      }
    }
    onDeleteEvent(id);
  };

  const getEventForDay = (day: number) => {
    const paddedMonth = (currentMonthIdx + 1).toString().padStart(2, '0');
    const paddedDay = day.toString().padStart(2, '0');
    const formattedDate = `${currentYear}-${paddedMonth}-${paddedDay}`;
    return events.filter((e) => {
      if (!e.date) return false;
      const parts = e.date.split('-');
      if (parts.length === 3) {
        const y = parts[0];
        const m = parts[1].padStart(2, '0');
        const d = parts[2].padStart(2, '0');
        return `${y}-${m}-${d}` === formattedDate;
      }
      return e.date === formattedDate;
    });
  };

  // Slice days to show only the selected week's row if viewType is 'semana'
  const getDaysToRender = () => {
    if (viewType === 'mes') {
      return calendarDays;
    }
    // Check if the selected month/year is currently being viewed
    const isCurMonthSelected = selectedMonthIdx === currentMonthIdx && selectedYear === currentYear;
    const targetDay = isCurMonthSelected ? selectedDay : realTodayDay;
    const selectedIdx = calendarDays.findIndex((day) => day === targetDay);
    if (selectedIdx === -1) {
      return calendarDays.slice(0, 7);
    }
    const rowStart = Math.floor(selectedIdx / 7) * 7;
    return calendarDays.slice(rowStart, rowStart + 7);
  };

  const daysToRender = getDaysToRender();

  // Dynamic alert banners for events scheduled for TODAY
  const todayDateStr = new Date().toISOString().substring(0, 10);
  const todaysEvents = events.filter((e) => e.date === todayDateStr);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-28 animate-in fade-in duration-300">
      
      {/* 5. TODAY'S ALERTS/NOTIFICATIONS SECTION */}
      {todaysEvents.length > 0 && (
        <div className="lg:col-span-3 space-y-2.5">
          {todaysEvents.map((evt) => (
            <div
              key={`today-alert-${evt.id}`}
              className="bg-rose-500/10 border border-rose-500/25 p-4 rounded-xl flex items-center justify-between text-white shadow-[0_0_15px_rgba(239,68,68,0.05)]"
            >
              <div className="flex items-center gap-3">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-400 animate-ping shrink-0" />
                <span className="text-xs font-semibold">
                  Hoje você tem o compromisso:{' '}
                  <span className="text-[#39FF14] font-bold">{evt.title}</span> da matéria{' '}
                  <span className="text-[#39FF14] font-bold">
                    {evt.materia_nome || 'Sem matéria especificada'}
                  </span>{' '}
                  às <span className="font-mono text-zinc-300 font-bold">{evt.time}</span>.
                </span>
              </div>
              <span className="text-[10px] font-bold font-mono px-2 py-0.5 bg-rose-500/20 text-rose-400 rounded-md border border-rose-500/10 shrink-0 select-none uppercase">
                {evt.type}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 1. CALENDAR GRID DISPLAY */}
      <div className="lg:col-span-2 bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Calendar className="text-[#39FF14] h-5 w-5" />
            <span className="text-sm font-bold text-white capitalize">
              {currentMonthName} {currentYear}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Prev/Next Month Controls */}
            <div className="flex items-center gap-1.5 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={handlePrevMonth}
                className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
                title="Mês Anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={handleNextMonth}
                className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
                title="Próximo Mês"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Mes / Semana Toggle */}
            <div className="flex border border-zinc-800 p-0.5 bg-zinc-950 rounded-lg">
              <button
                onClick={() => setViewType('mes')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewType === 'mes' ? 'bg-zinc-900 text-white font-bold' : 'text-zinc-500'
                }`}
              >
                Mês
              </button>
              <button
                onClick={() => setViewType('semana')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewType === 'semana' ? 'bg-zinc-900 text-white font-bold' : 'text-zinc-500'
                }`}
              >
                Semana
              </button>
            </div>
          </div>
        </div>

        {/* Calendar Grid representation */}
        <div className="border border-zinc-850 bg-zinc-950/40 rounded-xl p-4.5">
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-mono text-zinc-500 mb-3 uppercase tracking-widest">
            <span>Dom</span>
            <span>Seg</span>
            <span>Ter</span>
            <span>Qua</span>
            <span>Qui</span>
            <span>Sex</span>
            <span>Sáb</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {daysToRender.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="bg-transparent h-14" />;
              }

              const dayEvents = getEventForDay(day);
              const isSelected = selectedDay === day && selectedMonthIdx === currentMonthIdx && selectedYear === currentYear;
              // 1. Dynamic current day of real today date light indicator
              const isToday = isRealTodayMonth && day === realTodayDay;

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  onClick={() => handleDayClick(day)}
                  className={`h-15 rounded-xl relative flex flex-col justify-between items-center p-1.5 border transition-all cursor-pointer ${
                    isToday
                      ? 'bg-[#39FF14]/10 border-[#39FF14] text-[#39FF14] font-extrabold shadow-[0_0_10px_rgba(57,255,20,0.25)]'
                      : isSelected
                      ? 'bg-rose-500/15 border-rose-550 text-white shadow-[0_0_10px_rgba(239,68,68,0.15)]'
                      : 'bg-zinc-950/60 border-zinc-900 text-zinc-400 hover:border-zinc-800 hover:bg-zinc-900/40'
                  }`}
                >
                  <span className={`text-xs font-mono ${isToday ? 'bg-rose-500/20 px-1.5 py-0.5 rounded-full block' : ''}`}>{day}</span>

                  {/* 1. Integration of commitments under day index + short name */}
                  {dayEvents.length > 0 && (
                    <div className="w-full mt-1 flex flex-col items-center gap-0.5 pointer-events-none">
                      <div className="flex gap-0.5 justify-center">
                        {dayEvents.map((e) => (
                          <span
                            key={e.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              e.type === 'simulado'
                                ? 'bg-amber-400 shadow-sm'
                                : e.type === 'prova'
                                ? 'bg-rose-500 shadow-sm'
                                : 'bg-indigo-400 shadow-sm'
                            }`}
                          />
                        ))}
                      </div>

                      <span className="text-[7px] text-zinc-500 truncate w-full text-center tracking-tighter leading-none block">
                        {dayEvents[0].title}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Detail or Quick Add Action Trigger */}
        <div className="flex items-center justify-between bg-zinc-950 border border-zinc-850 p-4 rounded-xl">
          <div>
            <span className="text-[10px] text-zinc-500 font-mono block">Data Selecionada:</span>
            <span className="text-xs text-zinc-200 font-bold capitalize">
              {selectedDay ? `${selectedDay} de ${monthNamesStr[selectedMonthIdx]} de ${selectedYear}` : 'Selecione um dia'}
            </span>
          </div>

          <button
            onClick={() => {
              setShowAddForm(!showAddForm);
            }}
            className="bg-zinc-900 border border-zinc-800 hover:border-rose-500 hover:text-rose-455 text-zinc-350 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Novo Evento
          </button>
        </div>

        {/* QUICK NEW EVENT PANEL */}
        {showAddForm && (
          <form
            onSubmit={handleAddEventSubmit}
            className="bg-zinc-950 border border-rose-500/20 p-5 rounded-xl space-y-4 animate-in duration-200"
          >
            <h5 className="text-xs font-semibold text-rose-450 uppercase font-mono tracking-wider">
              Criar Novo Compromisso
            </h5>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-zinc-505 mb-1 font-mono">Título do Evento</label>
                <input
                  type="text"
                  required
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="Ex: Prova Geral I"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-rose-500/60"
                />
              </div>

              <div>
                <label className="block text-[10px] text-zinc-505 mb-1 font-mono">Categoria</label>
                <select
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value as any)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none text-zinc-300"
                >
                  <option value="simulado">Simulado</option>
                  <option value="prova">Prova / Exame</option>
                  <option value="outro">Outro Compromisso</option>
                </select>
              </div>
            </div>

            {/* 3. Dropdown obrigatório - Matéria Associada do Supabase */}
            <div>
              <label className="block text-[10px] text-zinc-505 mb-1 font-mono">Matéria Associada (Obrigatório) *</label>
              <select
                required
                value={newEventMateriaId}
                onChange={(e) => {
                  const id = e.target.value;
                  setNewEventMateriaId(id);
                  const disc = disciplines.find((d) => d.id === id);
                  if (disc) {
                    setNewEventMateriaNome(disc.name);
                  }
                }}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none text-zinc-300"
              >
                <option value="">-- Selecione uma Matéria --</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* 2. Sincronização da data selecionada */}
              <div>
                <label className="block text-[10px] text-zinc-505 mb-1 font-mono">Data</label>
                <input
                  type="date"
                  required
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] text-zinc-505 mb-1 font-mono">Horário (HH:MM)</label>
                <input
                  type="time"
                  required
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-rose-500 hover:bg-rose-400 text-black font-extrabold text-xs py-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-lg"
            >
              <ClipboardPlus className="h-4 w-4" />
              Agendar Compromisso
            </button>
          </form>
        )}
      </div>

      {/* 2. RIGHT PANEL: FUTURE EVENTS & SUGGESTED REVISIONS */}
      <div className="space-y-5">
        
        {/* APP SUGGESTED SMART REVISIONS */}
        <div className="bg-zinc-900/60 border border-[#39FF14]/25 p-6 rounded-2xl relative overflow-hidden backdrop-blur-md shadow-[0_0_20px_rgba(57,255,20,0.02)]">
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#39FF14]/5 rounded-full blur-[40px] pointer-events-none" />

          <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-widest font-mono flex items-center gap-2 mb-3.5 select-none">
            <Sparkles className="text-[#39FF14] h-4.5 w-4.5 animate-pulse shrink-0" />
            Sugestões de Revisão do Dia
          </h4>

          <p className="text-[11px] text-zinc-400 font-sans leading-normal mb-4">
            Algoritmo inteligente de distanciamento: priorizando subtemas de matérias <span className="text-[#39FF14] font-bold font-mono">CURSANDO</span> com maior tempo sem revisão.
          </p>

          <div className="space-y-3">
            {revisionSuggestions.length === 0 ? (
              <p className="text-zinc-500 text-xs py-5 text-center italic font-mono bg-zinc-950/40 rounded-xl border border-zinc-900/60">
                Tudo revisado! Nenhuma matéria ativa ou subtema registrado pendente de revisão.
              </p>
            ) : (
              revisionSuggestions.map((sug, i) => (
                <div
                  key={i}
                  className="bg-zinc-950/60 border border-zinc-850/60 p-3.5 rounded-xl transition-all hover:border-[#39FF14]/35 hover:bg-zinc-950 flex flex-col gap-1 relative overflow-hidden group"
                >
                  <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: sug.color }} />

                  <div className="pl-2.5 flex items-center justify-between gap-2">
                    <span
                      className="text-[9.5px] uppercase font-mono tracking-wider font-extrabold"
                      style={{ color: sug.color }}
                    >
                      {sug.disciplineName}
                    </span>
                    <span className="text-[8px] font-mono font-extrabold text-[#39FF14] bg-[#39FF14]/10 px-1.5 py-0.5 rounded-md border border-[#39FF14]/15">
                      CURSANDO
                    </span>
                  </div>

                  <div className="pl-2.5 mt-0.5">
                    <span className="text-xs font-bold text-zinc-100 block truncate group-hover:text-white transition-colors">
                      {sug.subtheme}
                    </span>
                    <span className="text-[10px] text-amber-500 font-mono flex items-center gap-1 mt-1.5 font-semibold">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {sug.isNeverStudied
                        ? 'Sem estudo registrado deste tópico!'
                        : `⚠️ Sem revisão há ${sug.daysAgo} dias`}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* COMPROMISSOS LOG COMPACT LIST */}
        <div className="bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl">
          <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono flex items-center justify-between mb-4">
            <span className="flex items-center gap-1.5">
              <Clock className="text-rose-450 h-4 w-4" />
              Compromissos
            </span>
            <span className="text-[10px] text-zinc-550 font-mono">{events.length}</span>
          </h4>

          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {events.length === 0 ? (
              <p className="text-zinc-650 text-xs py-8 text-center italic font-mono bg-zinc-950/40 rounded-xl">
                Nenhum compromisso agendado.
              </p>
            ) : (
              events.map((evt) => (
                <div
                  key={evt.id}
                  className="bg-zinc-950/90 border border-zinc-850 p-3.5 rounded-xl flex items-center justify-between gap-2.5 hover:border-zinc-800 transition-all"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          evt.type === 'simulado'
                            ? 'bg-amber-400'
                            : evt.type === 'prova'
                            ? 'bg-rose-500'
                            : 'bg-zinc-500'
                        }`}
                      />
                      <span className="text-xs font-bold text-zinc-200 truncate block">{evt.title}</span>
                    </div>
                    
                    <p className="text-[10px] text-zinc-500 mt-1 font-mono">
                      {evt.date} às {evt.time}
                    </p>
                    
                    {evt.materia_nome && (
                      <span className="text-[9px] bg-zinc-900 border border-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded mt-1.5 inline-block font-sans truncate max-w-full">
                        Matéria: {evt.materia_nome}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[8px] uppercase font-mono tracking-wider text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded select-none">
                      {evt.type}
                    </span>
                    <button
                      onClick={() => handleDeleteEventClick(evt.id)}
                      className="p-1 text-zinc-600 hover:text-rose-500 rounded-md transition-all cursor-pointer"
                      title="Excluir evento"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 4. ACTIVE RECALL FLASHCARDS BOX (Hides box completely if false, displays error banner gracefully if active but not reachable) */}
        {ankiEnabled && (
          <div className="bg-zinc-900/60 border border-indigo-500/35 p-6 rounded-2xl animate-in duration-300">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-widest font-mono flex items-center gap-1.5">
                <Sparkles className="text-indigo-400 h-4 w-4 shrink-0" />
                Cards do Anki
              </h4>
              <span className={`text-[9px] font-mono font-black ${
                ankiConnected
                  ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                  : 'text-zinc-500 bg-zinc-500/10 border border-zinc-700/20'
              } px-1.5 py-0.5 rounded`}>
                {ankiConnected ? 'Conectado' : 'Desconectado'}
              </span>
            </div>

            {ankiConnected ? (
              <>
                <div className="p-4 bg-zinc-950 rounded-xl border border-zinc-850 mb-4 text-center animate-in fade-in duration-200">
                  <Code className="text-indigo-400 h-6 w-6 mx-auto mb-2 animate-bounce" />
                  <p className="text-xs font-bold text-white mb-1">AnkiConnect Ativo</p>
                  <p className="text-[11px] text-zinc-400 leading-normal">
                    Você tem{' '}
                    <span className="text-[#39FF14] font-mono font-extrabold text-sm font-bold bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                      {ankiPendingCount !== null ? ankiPendingCount : '12'}
                    </span>{' '}
                    revisões agendadas pendentes na sua fila local.
                  </p>
                </div>

                <button
                  onClick={handleLaunchAnki}
                  className="w-full bg-indigo-600 hover:bg-indigo-550 text-white font-extrabold text-xs py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-lg select-none"
                >
                  Praticar no Anki
                </button>
              </>
            ) : (
              <div className="animate-in fade-in duration-250">
                <div className="p-4 bg-red-950/20 rounded-xl border border-red-900/30 mb-4 text-center">
                  <p className="text-xs font-bold text-red-400 mb-1.5 flex items-center justify-center gap-1.5">
                    <span>⚠️</span> Conexão Indisponível
                  </p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed text-left sm:text-center">
                    Não foi possível sincronizar. Certifique-se de que o aplicativo do Anki está aberto no seu computador com a extensão AnkiConnect instalada.
                  </p>
                </div>

                <button
                  onClick={checkAnki}
                  disabled={ankiChecking}
                  type="button"
                  className="w-full bg-zinc-800 hover:bg-zinc-750 disabled:opacity-55 text-zinc-200 font-extrabold text-xs py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow"
                >
                  {ankiChecking ? 'Tentando Sincronizar...' : 'Tentar Conectar Novamente'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. POS-EVENT REDIRECT MODAL PROMPT */}
      {eventToPrompt && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#0c0c0c] border border-zinc-900 rounded-2xl p-6 text-white shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <div className="h-10 w-10 bg-amber-500/10 border border-amber-500/20 rounded-full flex items-center justify-center mb-4">
              <Sparkles className="h-5 w-5 text-amber-400" />
            </div>

            <h3 className="text-base font-bold text-white mb-2 leading-snug">
              Você realizou o evento "{eventToPrompt.title}"?
            </h3>
            
            <p className="text-xs text-zinc-400 leading-relaxed mb-6">
              Como esse compromisso da matéria <span className="text-[#39FF14] font-bold">{eventToPrompt.materia_nome || 'Sem Matéria'}</span> é classificado como{' '}
              <span className="text-amber-500 font-bold font-mono bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20">
                {eventToPrompt.type.toUpperCase()}
              </span>{' '}
              e já encerrou, você quer registrar o seu desempenho de acertos na sua aba de Simulados agora?
            </p>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => handleConfirmPrompt(false)}
                className="px-4 py-2 text-xs text-zinc-500 hover:text-white cursor-pointer select-none"
              >
                Não, dispensar
              </button>
              <button
                onClick={() => handleConfirmPrompt(true)}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold rounded-xl cursor-pointer select-none transition-all shadow-lg shadow-amber-500/10"
              >
                Sim, registrar desempenho!
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
