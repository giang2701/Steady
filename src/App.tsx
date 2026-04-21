import { useState, useEffect, useMemo, FormEvent, ChangeEvent } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays, 
  eachDayOfInterval,
  isToday,
  parseISO
} from 'date-fns';
import { vi } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  Settings2,
  Calendar as CalendarIcon,
  Flame,
  Trophy,
  Book,
  Activity,
  Coffee,
  Heart,
  Star,
  Lightbulb,
  Code,
  Moon,
  Bike,
  Sun,
  Download,
  Upload,
  CalendarDays,
  Sparkles,
  Award
} from 'lucide-react';

interface Habit {
  id: string;
  name: string;
  color: string;
  iconId: string;
  completedDates: string[]; // ISO format YYYY-MM-DD
  createdAt: string;
}

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: any;
  color: string;
  unlocked: boolean;
}

const HABIT_ICONS = [
  { id: 'flame', icon: Flame },
  { id: 'trophy', icon: Trophy },
  { id: 'book', icon: Book },
  { id: 'run', icon: Activity },
  { id: 'coffee', icon: Coffee },
  { id: 'heart', icon: Heart },
  { id: 'star', icon: Star },
  { id: 'idea', icon: Lightbulb },
  { id: 'code', icon: Code },
  { id: 'moon', icon: Moon },
  { id: 'bike', icon: Bike },
];

const COLORS = [
  '#4ADE80', // Green
  '#60A5FA', // Blue
  '#F87171', // Red
  '#FBBF24', // Yellow
  '#A78BFA', // Purple
  '#F472B6', // Pink
  '#2DD4BF', // Teal
];

export default function App() {
  // Initialize from localStorage immediately to avoid race conditions
  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('steady_habits') : null;
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved habits', e);
        return [];
      }
    }
    return [];
  });

  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  const [activeHabitId, setActiveHabitId] = useState<string | null>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('steady_habits') : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.length > 0 ? parsed[0].id : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitColor, setNewHabitColor] = useState(COLORS[0]);
  const [newHabitIconId, setNewHabitIconId] = useState(HABIT_ICONS[0].id);
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<Date | null>(null);
  const [habitToDelete, setHabitToDelete] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('steady_darkMode');
      if (saved !== null) return saved === 'true';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // Calculate Badges for the active habit
  const activeHabit = useMemo(() => 
    habits.find(h => h.id === activeHabitId) || null
  , [habits, activeHabitId]);

  const badges = useMemo((): Badge[] => {
    if (!activeHabit) return [];
    
    const dates = [...activeHabit.completedDates].sort();
    let currentStreak = 0;
    let maxStreak = 0;
    
    // Basic streak calculation
    if (dates.length > 0) {
      let tempStreak = 1;
      for (let i = 1; i < dates.length; i++) {
        const prev = parseISO(dates[i-1]);
        const curr = parseISO(dates[i]);
        const diffInDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffInDays === 1) {
          tempStreak++;
        } else if (diffInDays > 1) {
          tempStreak = 1;
        }
        maxStreak = Math.max(maxStreak, tempStreak);
      }
      currentStreak = tempStreak;
    }

    // Check for any month completion (Group dates by month-year)
    const monthGroups: Record<string, string[]> = {};
    activeHabit.completedDates.forEach(d => {
      const monthYear = d.substring(0, 7); // YYYY-MM
      if (!monthGroups[monthYear]) monthGroups[monthYear] = [];
      monthGroups[monthYear].push(d);
    });

    const hasPerfectMonth = Object.entries(monthGroups).some(([monthYear, completedDays]) => {
      const [year, month] = monthYear.split('-').map(Number);
      const daysInMonth = eachDayOfInterval({
        start: startOfMonth(new Date(year, month - 1)),
        end: endOfMonth(new Date(year, month - 1))
      }).length;
      return completedDays.length >= daysInMonth;
    });

    return [
      {
        id: 'streak-3',
        name: 'Tuần Phủ Đầu',
        description: 'Duy trì thói quen 3 ngày liên tiếp',
        icon: Flame,
        color: '#F87171',
        unlocked: maxStreak >= 3
      },
      {
        id: 'streak-7',
        name: 'Chiến Binh Kỷ Luật',
        description: 'Duy trì thói quen 7 ngày liên tiếp',
        icon: Star,
        color: '#FBBF24',
        unlocked: maxStreak >= 7
      },
      {
        id: 'month-perfect',
        name: 'Tháng Hoàn Hảo',
        description: 'Hoàn thành mọi ngày trong một tháng bất kỳ',
        icon: Trophy,
        color: '#4ADE80',
        unlocked: hasPerfectMonth
      },
      {
        id: 'streak-30',
        name: 'Kỷ Nguyên Mới',
        description: 'Chạm mốc 30 ngày kỷ luật',
        icon: Sparkles,
        color: '#A78BFA',
        unlocked: maxStreak >= 30
      }
    ];
  }, [activeHabit]);

  // Dark mode effect
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('steady_darkMode', String(isDarkMode));
  }, [isDarkMode]);

  // Initial loading effect - Reduced delay for better UX
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  // Sync to localStorage whenever habits change
  useEffect(() => {
    localStorage.setItem('steady_habits', JSON.stringify(habits));
  }, [habits]);

  const handleAddHabit = (e: FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;

    const newHabit: Habit = {
      id: crypto.randomUUID(),
      name: newHabitName.trim(),
      color: newHabitColor,
      iconId: newHabitIconId,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };

    setHabits([...habits, newHabit]);
    setActiveHabitId(newHabit.id);
    setNewHabitName('');
    setIsAddingHabit(false);
  };

  const deleteHabit = (id: string) => {
    const nextHabits = habits.filter(h => h.id !== id);
    setHabits(nextHabits);
    if (activeHabitId === id) {
      setActiveHabitId(nextHabits.length > 0 ? nextHabits[0].id : null);
    }
    setHabitToDelete(null);
  };

  const toggleDate = (date: Date) => {
    if (!activeHabitId) return;

    // Realtime check: Only allow marking for the current day
    // "quá ngày r thì ko đánh dấu dc" (past blocked)
    // "chưa sang ngày hôm sau ko cho tích" (future blocked)
    if (!isToday(date)) return;

    const dateStr = format(date, 'yyyy-MM-dd');
    const isCompleted = activeHabit?.completedDates.includes(dateStr);

    if (isCompleted) {
      // Prompt before removing a completed mark
      setConfirmDeleteDate(date);
    } else {
      // Mark immediately
      applyToggle(date);
    }
  };

  const applyToggle = (date: Date | null) => {
    if (!date || !activeHabitId) return;
    const dateStr = format(date, 'yyyy-MM-dd');
    
    setHabits(prev => prev.map(h => {
      if (h.id !== activeHabitId) return h;
      
      const isCompleted = h.completedDates.includes(dateStr);
      if (!isCompleted) triggerConfetti();
      
      return {
        ...h,
        completedDates: isCompleted 
          ? h.completedDates.filter(d => d !== dateStr)
          : [...h.completedDates, dateStr]
      };
    }));
    setConfirmDeleteDate(null);
  };

  const triggerConfetti = () => {
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

    const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

    const interval: any = setInterval(function() {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        return clearInterval(interval);
      }

      const particleCount = 50 * (timeLeft / duration);
      confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
      confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
    }, 250);
  };

  const exportData = () => {
    const data = JSON.stringify({ habits, isDarkMode });
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `steady_backup_${format(new Date(), 'yyyyMMdd_HHmm')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importData = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        if (parsed.habits && Array.isArray(parsed.habits)) {
          setHabits(parsed.habits);
          if (parsed.habits.length > 0) setActiveHabitId(parsed.habits[0].id);
          alert('Nhập dữ liệu thành công!');
        } else {
          alert('Tập tin không đúng định dạng!');
        }
      } catch (err) {
        alert('Lỗi khi đọc file backup!');
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  const calculateStreak = (habit: Habit) => {
    let streak = 0;
    let checkDate = new Date();
    const completedSet = new Set(habit.completedDates);

    // If not completed today, check starting from yesterday
    if (!completedSet.has(format(checkDate, 'yyyy-MM-dd'))) {
      checkDate = addDays(checkDate, -1);
    }

    while (completedSet.has(format(checkDate, 'yyyy-MM-dd'))) {
      streak++;
      checkDate = addDays(checkDate, -1);
    }
    return streak;
  };

  const completionRate = useMemo(() => {
    if (!activeHabit) return 0;
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const daysInMonth = eachDayOfInterval({ start, end });
    const completedInMonth = activeHabit.completedDates.filter(d => {
      const date = parseISO(d);
      return date >= start && date <= end;
    });
    return Math.round((completedInMonth.length / daysInMonth.length) * 100);
  }, [activeHabit, currentMonth]);

  // Calendar logic
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
  
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  return (
    <div id="steady-app-root" className="min-h-screen bg-bg-main p-3 md:p-6 lg:p-8">
      {/* Loading Splash Screen */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="fixed inset-0 z-[100] bg-white dark:bg-bg-main flex flex-col items-center justify-center transition-colors duration-300"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ 
                duration: 0.8, 
                repeat: Infinity, 
                repeatType: "reverse",
                ease: "easeInOut" 
              }}
              className="flex flex-col items-center"
            >
              <div className="w-20 h-20 bg-indigo-600 rounded-[28px] flex items-center justify-center shadow-2xl shadow-indigo-200 dark:shadow-indigo-900/50 mb-6">
                <Flame size={40} className="text-white" />
              </div>
              <h1 className="text-4xl font-black tracking-tighter text-slate-900 dark:text-white">Steady.</h1>
              <div className="mt-8 flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    animate={{ 
                      scale: [1, 1.5, 1],
                      opacity: [0.3, 1, 0.3]
                    }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.2
                    }}
                    className="w-2 h-2 bg-indigo-500 rounded-full"
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto grid grid-cols-12 gap-3 md:gap-5">
        
        {/* Header - Span 12 */}
        <header className="col-span-12 flex flex-col md:flex-row justify-between items-center gap-6 pb-8 pt-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-5"
          >
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-600 to-indigo-400 rounded-[22px] blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative w-14 h-14 bg-indigo-600 dark:bg-indigo-500 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/50 dark:shadow-indigo-900/30">
                <Flame size={32} className="text-white" />
              </div>
            </div>
            <div className="flex flex-col">
              <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-text-primary leading-tight drop-shadow-sm dark:drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
                Steady<span className="text-indigo-500">.</span>
              </h1>
              <div className="flex items-center gap-2 h-4">
                <span className="text-[10px] md:text-sm font-bold uppercase tracking-[0.25em] text-text-secondary opacity-60">Persistence Engine</span>
              </div>
            </div>
          </motion.div>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <div className="flex items-center gap-3 px-5 py-2.5 bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-100 dark:border-emerald-500/20 rounded-full">
              <div className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Dữ liệu an toàn tại máy</span>
            </div>

            <button 
              onClick={() => setIsAddingHabit(true)}
              className="w-full sm:w-auto group relative flex items-center justify-center gap-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-7 py-3.5 rounded-2xl font-bold transition-all hover:translate-y-[-2px] active:scale-95 shadow-xl shadow-slate-200 dark:shadow-none"
            >
              <Plus size={20} strokeWidth={3} />
              <span className="text-sm md:text-base">Mục Tiêu Mới</span>
            </button>
          </div>
        </header>

        {/* Main Content Area - Calendar (Span 12 on mobile/tablet, 8 on desktop) */}
        <main id="main-calendar" className="col-span-12 lg:col-span-8 lg:row-span-5 bento-card flex flex-col min-h-[450px] md:min-h-[500px] p-4 sm:p-6 lg:p-8">
          {activeHabit ? (
            <>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2 text-text-primary">
                    {activeHabit.iconId && (() => {
                      const IconComp = HABIT_ICONS.find(i => i.id === activeHabit.iconId)?.icon || Flame;
                      return <IconComp size={24} className="text-indigo-500" />;
                    })()}
                    {activeHabit.name}
                  </h2>
                  <p className="text-text-secondary text-xs md:text-sm italic capitalize">
                    {format(currentMonth, 'MMMM, yyyy', { locale: vi })}
                  </p>
                </div>
                <div className="flex gap-2 w-full sm:w-auto justify-between sm:justify-end">
                  <button 
                    onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                    className="p-2 md:p-3 hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent hover:border-slate-100 dark:hover:border-slate-700 rounded-xl text-slate-400 transition-all"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button 
                    onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                    className="p-2 md:p-3 hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent hover:border-slate-100 dark:hover:border-slate-700 rounded-xl text-slate-400 transition-all"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 md:gap-3 text-center mb-4">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => (
                  <span key={day} className="text-[9px] md:text-[10px] uppercase font-bold text-text-secondary">
                    {day}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5 md:gap-3 flex-grow">
                {calendarDays.map((date) => {
                  const dateStr = format(date, 'yyyy-MM-dd');
                  const isCompleted = activeHabit.completedDates.includes(dateStr);
                  const isCurrentMonth = isSameMonth(date, currentMonth);
                  const today = isToday(date);
                  
                  const todayObj = new Date();
                  todayObj.setHours(0,0,0,0);
                  const dObj = new Date(date);
                  dObj.setHours(0,0,0,0);
                  const isPast = dObj < todayObj;

                    return (
                      <motion.div
                        key={dateStr}
                        whileHover={today && isCurrentMonth ? { scale: 0.96 } : (isCurrentMonth && !isCompleted ? { scale: 1.05 } : {})}
                        whileTap={today && isCurrentMonth ? { scale: 0.92 } : {}}
                        onClick={() => toggleDate(date)}
                        className={`
                          calendar-day-base
                          ${!isCurrentMonth ? 'opacity-[0.05] pointer-events-none' : 'opacity-100'}
                          ${today && !isCompleted ? 'ring-2 ring-indigo-500 bg-white dark:bg-slate-800 z-10 shadow-xl shadow-indigo-500/10' : ''}
                          ${isCompleted ? 'shadow-none' : ''}
                          ${!isCompleted && !today && isCurrentMonth ? 'bg-transparent' : 'cursor-pointer'}
                          ${isPast && !isCompleted && isCurrentMonth ? 'text-slate-400 dark:text-slate-600 font-medium' : ''}
                          ${!isPast && !today && !isCompleted && isCurrentMonth ? 'opacity-30' : ''}
                        `}
                      >
                        {/* Animated Background for Completed State */}
                        <AnimatePresence>
                          {isCompleted && (
                            <motion.div
                              initial={{ scale: 0.5, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.8, opacity: 0 }}
                              transition={{ type: "spring", stiffness: 400, damping: 25 }}
                              className="absolute inset-0 bg-indigo-500 dark:bg-indigo-600 rounded-xl md:rounded-2xl shadow-lg shadow-indigo-500/30 -z-10"
                            />
                          )}
                        </AnimatePresence>

                        <span className={`relative transition-colors duration-300 ${isCompleted ? 'text-white font-bold' : (today ? 'text-indigo-600 dark:text-indigo-400 font-black scale-110' : 'text-text-primary')}`}>
                          {format(date, 'd')}
                        </span>

                      {today && !isCompleted && (
                        <div className="absolute bottom-1.5 w-1 h-1 bg-indigo-500 rounded-full" />
                      )}

                      {isCompleted && (
                        <motion.div 
                          initial={{ scale: 0 }} 
                          animate={{ scale: 1 }} 
                          className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-white dark:bg-indigo-400 rounded-full border-2 border-indigo-500 dark:border-indigo-900 z-10" 
                        />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 md:py-20 text-slate-300">
              <CalendarIcon size={48} className="mb-4 opacity-20" />
              <p className="text-sm font-medium">Chọn một mục tiêu để xem chi tiết</p>
            </div>
          )}
        </main>

        {/* Info/Stats Area - Right Sidebar on desktop, part of grid on mobile/tablet */}
        
        {/* Settings/Actions - Desktop Only (or moved elsewhere on mobile) */}
        <div className="col-span-12 lg:col-span-12 flex items-center justify-between gap-4 bento-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
            >
              {isDarkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-500" />}
              <span className="hidden sm:inline">{isDarkMode ? 'Sáng' : 'Tối'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={exportData}
              className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
              title="Sao lưu dữ liệu"
            >
              <Download size={18} className="text-emerald-500" />
              <span className="hidden sm:inline">Sao lưu</span>
            </button>
            <label className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-wider cursor-pointer" title="Khôi phục dữ liệu">
              <Upload size={18} className="text-indigo-500" />
              <span className="hidden sm:inline">Khôi phục</span>
              <input type="file" accept=".json" onChange={importData} className="hidden" />
            </label>
          </div>
        </div>
        
        {/* Habit Selection List */}
        <div id="habit-selection" className="col-span-12 md:col-span-12 lg:col-span-4 lg:row-span-2 bento-card overflow-hidden flex flex-col p-5 sm:p-6">
          <span className="bento-header">Mục Tiêu Của Bạn</span>
          <div className="space-y-2 flex-grow overflow-y-auto max-h-[160px] md:max-h-[300px] lg:max-h-none pr-1 custom-scrollbar">
            <AnimatePresence mode="popLayout">
              {habits.map((habit) => (
                <motion.div
                  key={habit.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  onClick={() => setActiveHabitId(habit.id)}
                  className={`group relative flex items-center p-2.5 md:p-3 rounded-xl cursor-pointer transition-all border ${
                    activeHabitId === habit.id 
                      ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-900/50 shadow-sm' 
                      : 'bg-card-bg border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="mr-3 shrink-0 p-1.5 rounded-lg flex items-center justify-center transition-colors" style={{ backgroundColor: activeHabitId === habit.id ? (isDarkMode ? '#1e293b' : 'white') : 'transparent' }}>
                    {(() => {
                      const IconComp = HABIT_ICONS.find(i => i.id === (habit.iconId || 'flame'))?.icon || Flame;
                      return <IconComp size={16} style={{ color: habit.color }} />;
                    })()}
                  </div>
                  <span className={`flex-1 text-xs md:text-sm font-semibold truncate ${activeHabitId === habit.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>
                    {habit.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                      {habit.completedDates.length}d
                    </span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setHabitToDelete(habit.id); }}
                      className="p-1 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {habits.length === 0 && (
              <p className="text-[10px] text-slate-400 text-center py-4 italic">Chưa có mục tiêu nào</p>
            )}
          </div>
        </div>

        {/* Streak Stats Card */}
        <div className="col-span-12 sm:col-span-6 lg:col-span-4 lg:row-span-2 bg-indigo-600 rounded-[32px] p-5 sm:p-6 lg:p-8 text-white flex flex-col justify-between border border-indigo-700 shadow-xl shadow-indigo-100 overflow-hidden relative">
          <motion.div 
            className="absolute -right-4 -bottom-4 text-white/5" 
            animate={{ rotate: 360 }} 
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          >
            <Flame size={120} />
          </motion.div>
          
          <div className="flex justify-between items-start relative z-10">
            <div className="flex flex-col">
              <span className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">Chuỗi hiện tại</span>
              <AnimatePresence mode="wait">
                <motion.span 
                  key={activeHabit ? calculateStreak(activeHabit) : 'none'}
                  initial={{ scale: 0.8, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 1.2, opacity: 0, y: -10 }}
                  className="text-4xl md:text-5xl font-black italic tracking-tighter"
                >
                  {activeHabit ? calculateStreak(activeHabit) : '--'}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="bg-white/20 p-2.5 rounded-2xl">
              <Flame size={24} className="animate-pulse" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <h3 className="text-base md:text-lg font-bold">Ngày Liên Tiếp</h3>
            <p className="text-indigo-100 text-[10px] md:text-xs italic">Kỷ lục là hạt giống của thói quen.</p>
          </div>
        </div>

        {/* Completion Rate Card */}
        <div className="col-span-12 sm:col-span-6 lg:col-span-4 lg:row-span-1 bento-card flex flex-col justify-center gap-2 p-5 sm:p-6">
          <span className="bento-header">Tỉ lệ hoàn thành</span>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl md:text-3xl font-black italic leading-none">{activeHabit ? `${completionRate}%` : '--'}</span>
            <div className="flex flex-col items-end">
              <span className="text-emerald-500 font-bold text-[10px] md:text-xs">Tốt hơn</span>
              <span className="text-slate-400 text-[9px] uppercase tracking-tighter">Tháng này</span>
            </div>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${completionRate}%` }}
              className="h-full bg-indigo-500 rounded-full" 
            />
          </div>
        </div>

        {/* Badges/Achievements Card */}
        <div className="col-span-12 lg:col-span-4 lg:row-span-2 bento-card flex flex-col p-5 sm:p-6 lg:p-8">
          <div className="flex items-center justify-between mb-4">
            <span className="bento-header flex items-center gap-2">
              <Award size={16} className="text-amber-500" />
              Hệ thống Huy hiệu
            </span>
            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
              {badges.filter(b => b.unlocked).length}/{badges.length}
            </span>
          </div>
          
          <div className="grid grid-cols-4 gap-4 mt-2">
            {badges.map((badge) => (
              <div key={badge.id} className="relative group">
                <motion.div
                  whileHover={{ y: -5 }}
                  className={`
                    w-full aspect-square rounded-2xl flex items-center justify-center relative z-10 transition-all duration-300
                    ${badge.unlocked 
                      ? 'bg-white dark:bg-slate-800 shadow-lg shadow-black/5 border border-slate-100 dark:border-slate-700 cursor-pointer' 
                      : 'bg-slate-50/50 dark:bg-slate-900/50 border border-transparent grayscale opacity-40'}
                  `}
                >
                  {badge.unlocked && (
                    <motion.div 
                      layoutId={`glow-${badge.id}`}
                      className="absolute inset-2 rounded-full blur-xl opacity-20" 
                      style={{ backgroundColor: badge.color }}
                    />
                  )}
                  <badge.icon 
                    size={24} 
                    style={{ color: badge.unlocked ? badge.color : '#94a3b8' }} 
                    className={badge.unlocked ? "badge-pop" : ""}
                  />
                  
                  {/* Tooltip on Hover */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-3 py-2 bg-slate-900 text-white text-[10px] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                    <p className="font-bold">{badge.name}</p>
                    <p className="text-slate-400 text-[8px] leading-tight">{badge.description}</p>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                  </div>
                </motion.div>
                
                {badge.unlocked && (
                  <motion.div 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-800 flex items-center justify-center z-20 shadow-sm"
                  >
                    <CheckCircle2 size={8} className="text-white" strokeWidth={4} />
                  </motion.div>
                )}
              </div>
            ))}
          </div>
          
          <div className="mt-auto pt-6">
            <p className="text-[11px] text-text-secondary leading-relaxed">
              {badges.filter(b => b.unlocked).length === badges.length 
                ? "Thật phi thường! Bạn đã chinh phục toàn bộ thử thách." 
                : `Còn ${badges.length - badges.filter(b => b.unlocked).length} huy hiệu nữa để trở thành Kỷ Luật Gia.`}
            </p>
          </div>
        </div>

      </div>

      {/* Confirmation Modal for Habit Delete */}
      <AnimatePresence>
        {habitToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setHabitToDelete(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-card-bg p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] border border-slate-200 dark:border-card-border shadow-2xl w-full max-w-sm text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h2 className="text-xl font-bold mb-2 text-text-primary">Xóa mục tiêu?</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 leading-relaxed">
                Bạn có chắc chắn muốn xóa mục tiêu <strong>{habits.find(h => h.id === habitToDelete)?.name}</strong>? Toàn bộ dữ liệu của mục tiêu này sẽ bị xóa vĩnh viễn.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button 
                  onClick={() => setHabitToDelete(null)}
                  className="w-full sm:flex-1 py-3 px-4 sm:px-6 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold transition-colors order-2 sm:order-1"
                >
                  Hủy
                </button>
                <button 
                  onClick={() => deleteHabit(habitToDelete)}
                  className="w-full sm:flex-1 py-3 px-4 sm:px-6 bg-red-500 text-white hover:bg-red-600 rounded-2xl font-bold transition-all shadow-lg active:scale-95 order-1 sm:order-2"
                >
                  Xác nhận xóa
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal for Date Delete */}
      <AnimatePresence>
        {confirmDeleteDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setConfirmDeleteDate(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-card-bg p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] border border-slate-200 dark:border-card-border shadow-2xl w-full max-w-sm text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h2 className="text-xl font-bold mb-2 text-text-primary">Hủy đánh dấu?</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 leading-relaxed">
                Bạn có chắc chắn muốn hủy sự kiên trì cho ngày {format(confirmDeleteDate, 'dd/MM')} không? Điều này sẽ ảnh hưởng đến chuỗi của bạn.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button 
                  onClick={() => setConfirmDeleteDate(null)}
                  className="w-full sm:flex-1 py-3 px-4 sm:px-6 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold transition-colors order-2 sm:order-1"
                >
                  Hủy
                </button>
                <button 
                  onClick={() => applyToggle(confirmDeleteDate)}
                  className="w-full sm:flex-1 py-3 px-4 sm:px-6 bg-red-500 text-white hover:bg-red-600 rounded-2xl font-bold transition-all shadow-lg active:scale-95 order-1 sm:order-2"
                >
                  Xác nhận
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Habit Modal */}
      <AnimatePresence>
        {isAddingHabit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsAddingHabit(false)}
          >
            <motion.form
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-card-bg p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] border border-slate-200 dark:border-card-border shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
              onSubmit={handleAddHabit}
            >
              <h2 className="text-2xl font-black tracking-tight mb-6 text-text-primary">Mục tiêu mới</h2>
              <div className="space-y-6">
                <div>
                  <label className="text-xs uppercase tracking-widest font-bold text-text-secondary block mb-2">Tên mục tiêu</label>
                  <input 
                    autoFocus
                    type="text" 
                    value={newHabitName}
                    onChange={e => setNewHabitName(e.target.value)}
                    placeholder="VD: Chạy bộ 30p, Đọc sách..."
                    className="w-full text-lg sm:text-xl font-medium border-b-2 border-slate-100 dark:border-slate-800 focus:border-indigo-500 outline-none pb-2 transition-colors bg-transparent text-text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest font-bold text-text-secondary block mb-3">Biểu tượng</label>
                  <div className="grid grid-cols-6 sm:flex sm:flex-wrap gap-2 py-1">
                    {HABIT_ICONS.map(item => {
                      const IconComp = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setNewHabitIconId(item.id)}
                          className={`p-2 sm:p-2.5 rounded-xl transition-all flex items-center justify-center ${newHabitIconId === item.id ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 ring-1 ring-indigo-200 dark:ring-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                        >
                          <IconComp size={18} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest font-bold text-text-secondary block mb-3">Màu sắc</label>
                  <div className="flex flex-wrap gap-2.5 sm:gap-3">
                    {COLORS.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setNewHabitColor(color)}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full transition-transform ${newHabitColor === color ? 'ring-2 ring-indigo-500 ring-offset-2 scale-110' : 'hover:scale-105'}`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button 
                    type="button"
                    onClick={() => setIsAddingHabit(false)}
                    className="w-full sm:flex-1 py-3 px-6 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold transition-colors order-2 sm:order-1"
                  >
                    Hủy
                  </button>
                  <button 
                    type="submit"
                    className="w-full sm:flex-1 py-3 px-6 bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500 rounded-2xl font-bold transition-all shadow-lg active:scale-95 order-1 sm:order-2"
                  >
                    Tạo ngay
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: var(--card-border);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: var(--text-secondary);
        }
      `}} />
    </div>
  );
}
