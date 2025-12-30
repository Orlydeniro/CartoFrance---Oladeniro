
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DEPARTMENTS } from './services/departmentData';
import { GameMode, Department, GameState, BestScores } from './types';
import MapFrance from './components/MapFrance';
import { getDepartmentHint, getDepartmentFunFact } from './services/geminiService';
import { 
  MapPin, Search, GraduationCap, Trophy, RotateCcw, 
  Lightbulb, CheckCircle2, XCircle, Timer, BarChart3, 
  ChevronRight, PlayCircle, Award
} from 'lucide-react';

const QUESTIONS_PER_SERIES = 12;
const SECONDS_PER_QUESTION = 60;

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    totalAttempts: 0,
    currentMode: GameMode.IDENTIFY_ON_MAP,
    targetDepartment: null,
    feedback: 'none',
    selectedCode: null,
    isGameOver: false,
    questionIndex: 0,
    timeLeft: SECONDS_PER_QUESTION,
    isSeriesActive: false
  });

  const [bestScores, setBestScores] = useState<BestScores>(() => {
    const saved = localStorage.getItem('cartofrance_best_scores');
    return saved ? JSON.parse(saved) : {};
  });

  const [hint, setHint] = useState<string>("");
  const [funFact, setFunFact] = useState<string>("");
  const [loadingHint, setLoadingHint] = useState(false);
  const [correctCodes, setCorrectCodes] = useState<string[]>([]);
  const [wrongCodes, setWrongCodes] = useState<string[]>([]);
  const [userInput, setUserInput] = useState("");
  const timerRef = useRef<number | null>(null);

  const saveBestScore = (mode: string, score: number) => {
    const newBest = { ...bestScores, [mode]: Math.max(bestScores[mode] || 0, score) };
    setBestScores(newBest);
    localStorage.setItem('cartofrance_best_scores', JSON.stringify(newBest));
  };

  const startNewTurn = useCallback((mode?: GameMode, isReset: boolean = false) => {
    if (isReset) {
      setGameState(prev => ({
        ...prev,
        score: 0,
        totalAttempts: 0,
        questionIndex: 0,
        isGameOver: false,
        isSeriesActive: true,
        timeLeft: SECONDS_PER_QUESTION
      }));
      setCorrectCodes([]);
      setWrongCodes([]);
    }

    const randomDept = DEPARTMENTS[Math.floor(Math.random() * DEPARTMENTS.length)];
    setGameState(prev => ({
      ...prev,
      currentMode: mode || prev.currentMode,
      targetDepartment: randomDept,
      feedback: 'none',
      selectedCode: null,
      timeLeft: SECONDS_PER_QUESTION
    }));
    setHint("");
    setFunFact("");
    setUserInput("");
  }, []);

  // Timer effect
  useEffect(() => {
    if (gameState.isSeriesActive && !gameState.isGameOver && gameState.feedback === 'none') {
      timerRef.current = window.setInterval(() => {
        setGameState(prev => {
          if (prev.timeLeft <= 1) {
            // Time out
            handleTimeOut();
            return { ...prev, timeLeft: 0 };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [gameState.isSeriesActive, gameState.isGameOver, gameState.feedback]);

  const handleTimeOut = () => {
    setGameState(prev => ({ ...prev, feedback: 'wrong', totalAttempts: prev.totalAttempts + 1 }));
    setTimeout(() => moveToNextQuestion(), 1500);
  };

  const moveToNextQuestion = () => {
    if (gameState.questionIndex + 1 >= QUESTIONS_PER_SERIES) {
      setGameState(prev => ({ ...prev, isGameOver: true, isSeriesActive: false }));
      saveBestScore(gameState.currentMode, gameState.score + (gameState.feedback === 'correct' ? 1 : 0));
    } else {
      setGameState(prev => ({ ...prev, questionIndex: prev.questionIndex + 1 }));
      startNewTurn();
    }
  };

  const handleModeChange = (mode: GameMode) => {
    startNewTurn(mode, true);
  };

  const checkAnswer = (selectedCode: string | string[]) => {
    if (!gameState.targetDepartment || gameState.feedback !== 'none') return;

    const isCorrect = Array.isArray(selectedCode) 
      ? selectedCode.includes(gameState.targetDepartment.code) 
      : selectedCode === gameState.targetDepartment.code;

    if (isCorrect) {
      setGameState(prev => ({
        ...prev,
        score: prev.score + 1,
        totalAttempts: prev.totalAttempts + 1,
        feedback: 'correct',
        selectedCode: Array.isArray(selectedCode) ? selectedCode[0] : selectedCode
      }));
      setCorrectCodes(prev => [...prev, gameState.targetDepartment!.code]);
      getDepartmentFunFact(gameState.targetDepartment.name).then(setFunFact);
      
      setTimeout(() => {
        moveToNextQuestion();
      }, 3000);
    } else {
      setGameState(prev => ({
        ...prev,
        totalAttempts: prev.totalAttempts + 1,
        feedback: 'wrong'
      }));
      if (typeof selectedCode === 'string') {
        setWrongCodes(prev => [...prev, selectedCode]);
      }
      setTimeout(() => {
        setGameState(prev => ({ ...prev, feedback: 'none' }));
      }, 1500);
    }
  };

  const handleMapClick = (code: string) => {
    if (gameState.currentMode === GameMode.IDENTIFY_ON_MAP) {
      checkAnswer(code);
    }
  };

  const handleTextInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameState.targetDepartment || !userInput.trim() || gameState.feedback !== 'none') return;

    const targetValue = gameState.currentMode === GameMode.GUESS_CAPITAL 
      ? gameState.targetDepartment.capital 
      : gameState.targetDepartment.name;

    const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    
    if (normalize(userInput) === normalize(targetValue)) {
      checkAnswer(gameState.targetDepartment.code);
    } else {
      setGameState(prev => ({ ...prev, feedback: 'wrong', totalAttempts: prev.totalAttempts + 1 }));
      setTimeout(() => setGameState(prev => ({ ...prev, feedback: 'none' })), 1500);
    }
  };

  const requestHint = async () => {
    if (!gameState.targetDepartment) return;
    setLoadingHint(true);
    const h = await getDepartmentHint(gameState.targetDepartment.name, gameState.targetDepartment.capital);
    setHint(h);
    setLoadingHint(false);
  };

  // --- RENDERING VIEWS ---

  if (!gameState.isSeriesActive && !gameState.isGameOver) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-2xl space-y-8 animate-in zoom-in-95 duration-500">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center p-4 bg-blue-100 rounded-2xl mb-4">
              <MapPin className="w-12 h-12 text-blue-600" />
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">CartoFrance</h1>
            <p className="text-slate-500 font-medium">Relevez le défi des 12 départements !</p>
          </div>

          <div className="space-y-3">
             <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-2">Choisissez votre défi</h2>
             <div className="grid gap-3">
                {[
                  { mode: GameMode.IDENTIFY_ON_MAP, icon: Search, label: "Localiser sur la carte", color: "blue" },
                  { mode: GameMode.GUESS_CAPITAL, icon: MapPin, label: "Deviner le Chef-lieu", color: "indigo" },
                  { mode: GameMode.GUESS_DEPARTMENT, icon: Award, label: "Trouver le Département", color: "purple" }
                ].map(item => (
                  <button 
                    key={item.mode}
                    onClick={() => handleModeChange(item.mode)}
                    className="group flex items-center justify-between p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all text-left"
                  >
                    <div className="flex items-center gap-4">
                      <item.icon className="w-6 h-6 text-slate-400 group-hover:text-blue-500" />
                      <div>
                        <span className="block font-bold text-slate-800">{item.label}</span>
                        <span className="text-xs text-slate-500">Record: {bestScores[item.mode] || 0}/12</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-transform" />
                  </button>
                ))}
             </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState.isGameOver) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-[32px] p-10 shadow-2xl space-y-8 text-center animate-in slide-in-from-bottom-12 duration-500">
          <div className="relative inline-block">
            <Trophy className="w-24 h-24 text-yellow-400 mx-auto" />
            <div className="absolute -top-2 -right-2 bg-blue-600 text-white w-10 h-10 rounded-full flex items-center justify-center font-bold border-4 border-white">
              12
            </div>
          </div>
          
          <div className="space-y-2">
            <h2 className="text-4xl font-black text-slate-900">Série Terminée !</h2>
            <p className="text-slate-500 text-lg">Bravo pour ce parcours sur la carte de France.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
              <span className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Score Final</span>
              <span className="text-4xl font-black text-blue-600">{gameState.score}<span className="text-xl text-slate-300">/12</span></span>
            </div>
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
              <span className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Meilleur Score</span>
              <span className="text-4xl font-black text-slate-800">{bestScores[gameState.currentMode] || 0}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button 
              onClick={() => handleModeChange(gameState.currentMode)}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-xl shadow-blue-200"
            >
              <RotateCcw className="w-5 h-5" />
              Rejouer ce mode
            </button>
            <button 
              onClick={() => setGameState(prev => ({ ...prev, isGameOver: false, isSeriesActive: false }))}
              className="w-full bg-white text-slate-600 border-2 border-slate-100 py-4 rounded-2xl font-bold text-lg hover:bg-slate-50 transition-all"
            >
              Menu Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar - Controls and Stats */}
      <aside className="w-full md:w-80 bg-white border-r border-slate-200 p-6 flex flex-col gap-8 shadow-sm z-10">
        <div className="flex items-center gap-2 text-blue-600 font-bold text-2xl">
          <MapPin className="w-8 h-8" />
          <h1 onClick={() => setGameState(prev => ({ ...prev, isSeriesActive: false }))} className="cursor-pointer">CartoFrance</h1>
        </div>

        {/* Stats Card */}
        <div className="bg-slate-900 rounded-[2rem] p-6 text-white shadow-xl space-y-6 overflow-hidden relative group">
          <div className="absolute -top-12 -right-12 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl group-hover:bg-blue-500/30 transition-all"></div>
          
          <div className="flex justify-between items-center relative z-10">
            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase tracking-widest font-black">Progression</span>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-black">{gameState.questionIndex + 1}</span>
                <span className="text-slate-500 text-lg">/ {QUESTIONS_PER_SERIES}</span>
              </div>
            </div>
            <div className="text-right space-y-1">
              <span className="text-slate-400 text-[10px] uppercase tracking-widest font-black">Score</span>
              <div className="flex items-center gap-2 justify-end">
                <Trophy className="w-4 h-4 text-yellow-400" />
                <span className="text-3xl font-black text-blue-400">{gameState.score}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 relative z-10">
            <div className="flex justify-between text-[10px] font-black uppercase text-slate-500 tracking-wider">
              <span>Temps Restant</span>
              <span className={gameState.timeLeft < 10 ? 'text-red-400 animate-pulse' : 'text-blue-400'}>{gameState.timeLeft}s</span>
            </div>
            <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden border border-slate-700 p-0.5">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${gameState.timeLeft < 10 ? 'bg-red-500' : 'bg-blue-500'}`} 
                style={{ width: `${(gameState.timeLeft / SECONDS_PER_QUESTION) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Current Mode Info */}
        <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 space-y-2">
          <div className="flex items-center gap-2 text-blue-700 font-bold text-xs uppercase tracking-wider">
            <BarChart3 className="w-4 h-4" />
            Mode Actuel
          </div>
          <p className="font-bold text-slate-800">
             {gameState.currentMode === GameMode.IDENTIFY_ON_MAP && "Localiser sur la carte"}
             {gameState.currentMode === GameMode.GUESS_CAPITAL && "Deviner le Chef-lieu"}
             {gameState.currentMode === GameMode.GUESS_DEPARTMENT && "Trouver le Département"}
          </p>
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
             <Trophy className="w-3 h-3" /> Record: {bestScores[gameState.currentMode] || 0}/12
          </div>
        </div>

        <button 
          onClick={() => setGameState(prev => ({ ...prev, isSeriesActive: false, isGameOver: false }))}
          className="mt-auto flex items-center justify-center gap-2 w-full py-4 px-4 rounded-2xl border-2 border-slate-100 text-slate-600 hover:bg-slate-50 transition-all font-bold"
        >
          <RotateCcw className="w-4 h-4" />
          Abandonner la série
        </button>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col p-4 md:p-8 gap-6 max-h-screen overflow-y-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-400 uppercase tracking-widest text-sm">
              Question {gameState.questionIndex + 1}
            </h2>
            <div className="flex items-center gap-4 flex-wrap">
              {gameState.currentMode === GameMode.IDENTIFY_ON_MAP && (
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-black text-slate-900">Où est le département</span>
                  <span className="bg-blue-600 text-white px-5 py-2 rounded-2xl font-black shadow-lg shadow-blue-200 animate-in zoom-in-50">
                    {gameState.targetDepartment?.name}
                  </span>
                </div>
              )}
              {gameState.currentMode === GameMode.GUESS_CAPITAL && (
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-black text-slate-900">Chef-lieu de</span>
                  <span className="bg-indigo-600 text-white px-5 py-2 rounded-2xl font-black shadow-lg shadow-indigo-200">
                    {gameState.targetDepartment?.name}
                  </span>
                </div>
              )}
              {gameState.currentMode === GameMode.GUESS_DEPARTMENT && (
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-black text-slate-900">Département de</span>
                  <span className="bg-purple-600 text-white px-5 py-2 rounded-2xl font-black shadow-lg shadow-purple-200">
                    {gameState.targetDepartment?.capital}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={requestHint}
              disabled={loadingHint || !!hint}
              className="flex items-center gap-2 bg-amber-50 text-amber-700 border-2 border-amber-200 px-5 py-3 rounded-2xl hover:bg-amber-100 transition-all disabled:opacity-50 font-bold"
            >
              <Lightbulb className={`w-5 h-5 ${loadingHint ? 'animate-bounce' : ''}`} />
              {loadingHint ? "IA réfléchit..." : "Indice ?"}
            </button>
          </div>
        </header>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Section */}
          <div className="lg:col-span-2 relative min-h-[500px]">
            <MapFrance 
              onDepartmentClick={handleMapClick}
              highlightedCode={gameState.selectedCode}
              correctCodes={correctCodes}
              wrongCodes={wrongCodes}
            />
            
            {/* Feedback Overlay */}
            {gameState.feedback !== 'none' && (
              <div className={`absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-10 py-5 rounded-[2rem] shadow-2xl animate-in fade-in slide-in-from-top-8 duration-300 font-black text-2xl z-20 ${
                gameState.feedback === 'correct' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
              }`}>
                {gameState.feedback === 'correct' ? (
                  <>
                    <CheckCircle2 className="w-8 h-8" />
                    EXCELLENT !
                  </>
                ) : (
                  <>
                    <XCircle className="w-8 h-8" />
                    DOMMAGE !
                  </>
                )}
              </div>
            )}
          </div>

          {/* Interaction & Details Section */}
          <div className="space-y-6">
            {/* Timer circle for mobile/compact view */}
            <div className="lg:hidden flex justify-center">
               <div className="relative w-24 h-24 flex items-center justify-center">
                  <Timer className={`w-8 h-8 ${gameState.timeLeft < 10 ? 'text-red-500 animate-pulse' : 'text-blue-500'}`} />
                  <span className="absolute bottom-0 text-xl font-black">{gameState.timeLeft}s</span>
               </div>
            </div>

            {/* Text Input for guessing modes */}
            {(gameState.currentMode === GameMode.GUESS_CAPITAL || gameState.currentMode === GameMode.GUESS_DEPARTMENT) && (
              <div className="bg-white p-8 rounded-[2rem] border-2 border-slate-100 shadow-xl space-y-6">
                <form onSubmit={handleTextInputSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Votre réponse</label>
                    <input 
                      type="text"
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      placeholder="Saisissez ici..."
                      disabled={gameState.feedback !== 'none'}
                      className="w-full px-6 py-5 rounded-2xl bg-slate-50 border-2 border-slate-100 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white focus:border-blue-500 transition-all text-xl font-black placeholder:text-slate-300"
                      autoFocus
                    />
                  </div>
                  <button 
                    type="submit"
                    disabled={gameState.feedback !== 'none' || !userInput.trim()}
                    className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black text-lg hover:bg-blue-600 transition-all shadow-lg active:scale-[0.98] disabled:bg-slate-200"
                  >
                    Valider
                  </button>
                </form>
              </div>
            )}

            {/* Hint Box */}
            {hint && (
              <div className="bg-amber-50 p-6 rounded-[2rem] border-2 border-amber-100 shadow-sm space-y-3 animate-in slide-in-from-right-8 duration-300">
                <div className="flex items-center gap-2 text-amber-700 font-black text-xs uppercase tracking-widest">
                  <Lightbulb className="w-4 h-4" />
                  Indice de l'IA
                </div>
                <p className="text-amber-900 text-lg leading-relaxed italic font-medium">"{hint}"</p>
              </div>
            )}

            {/* Correct Answer & Fun Fact Box */}
            {gameState.feedback === 'correct' && (
              <div className="bg-green-50 p-8 rounded-[2rem] border-2 border-green-100 shadow-xl space-y-6 animate-in zoom-in-95">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-green-700 font-black text-xs uppercase tracking-widest">
                     <Award className="w-4 h-4" /> Débloqué !
                  </div>
                  <h3 className="text-3xl font-black text-green-900">
                    {gameState.targetDepartment?.name}
                  </h3>
                  <p className="text-green-700 text-lg font-bold">Préfecture : {gameState.targetDepartment?.capital}</p>
                </div>
                
                {funFact && (
                  <div className="pt-6 border-t border-green-200">
                    <p className="text-green-600 font-black text-[10px] mb-2 uppercase tracking-widest">L'anecdote</p>
                    <p className="text-green-900 leading-relaxed font-medium italic">{funFact}</p>
                  </div>
                )}
                
                <div className="flex items-center gap-2 text-green-600 font-black animate-pulse text-sm">
                  Prochaine question...
                </div>
              </div>
            )}

            {/* Placeholder / Instructions */}
            {gameState.feedback === 'none' && !hint && (
              <div className="bg-white p-8 rounded-[2rem] border-2 border-slate-100 shadow-sm space-y-6 text-center">
                 <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
                    <PlayCircle className="w-8 h-8 text-slate-300" />
                 </div>
                 <div className="space-y-2">
                    <h4 className="font-black text-slate-800">Prêt pour la suite ?</h4>
                    <p className="text-slate-500 text-sm leading-relaxed px-4">
                      {gameState.currentMode === GameMode.IDENTIFY_ON_MAP && "Repérez le département et cliquez dessus précisément."}
                      {gameState.currentMode === GameMode.GUESS_CAPITAL && "Trouvez le nom de la ville préfecture."}
                      {gameState.currentMode === GameMode.GUESS_DEPARTMENT && "Quel département possède cette préfecture ?"}
                    </p>
                 </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
