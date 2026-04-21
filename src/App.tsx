/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Bell, LogIn, LogOut, Trash2, CheckCircle, Clock, Volume2, VolumeX, Send, History, ListTodo } from 'lucide-react';
import { auth, signIn, subscribeToReminders, addReminder, completeReminder, deleteReminder, Reminder } from './lib/firebase';
import { parseReminderText } from './lib/gemini';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format } from 'date-fns';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [history, setHistory] = useState<Reminder[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = async (event: any) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
        setIsListening(false);
        handleProcessReminder(text);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  // Auth Listener
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
  }, []);

  // Reminders Listener
  useEffect(() => {
    if (user) {
      const unsubscribeReminders = subscribeToReminders(user.uid, 'pending', setReminders);
      const unsubscribeHistory = subscribeToReminders(user.uid, 'completed', setHistory);
      return () => {
        unsubscribeReminders();
        unsubscribeHistory();
      };
    }
  }, [user]);

  // Alert Checker
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      reminders.forEach(reminder => {
        if (now >= reminder.time && reminder.status === 'pending') {
          handleTriggerReminder(reminder);
        }
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [reminders, isMuted]);

  const speak = (text: string) => {
    if (isMuted) return;
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  const handleTriggerReminder = (reminder: Reminder) => {
    speak(`Hey, it's time to ${reminder.task}`);
    if (Notification.permission === 'granted') {
      new Notification('EchoRemind', { body: `Time to: ${reminder.task}` });
    }
  };

  const handleProcessReminder = async (text: string) => {
    if (!user || !text.trim()) return;
    setIsProcessing(true);
    try {
      const parsed = await parseReminderText(text);
      if (parsed) {
        await addReminder({
          userId: user.uid,
          task: parsed.task,
          time: parsed.time,
          priority: parsed.priority,
          status: 'pending',
          createdAt: new Date()
        });
        speak(`Scheduled: ${parsed.task} for ${format(parsed.time, 'h:mm a')}`);
      } else {
        speak("I couldn't clarify that as a reminder. Please try again.");
      }
    } catch (error) {
      console.error(error);
      speak("Engine fault during processing.");
    } finally {
      setIsProcessing(false);
      setTranscript('');
      setTextInput('');
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setTranscript('');
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const displayedList = showHistory ? history : reminders;

  if (!user) {
    return (
      <div className="min-h-screen bg-[#07080A] flex flex-col items-center justify-center text-[#E0E0E6] p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-10 max-w-md"
        >
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(99,102,241,0.4)]">
              <Bell className="w-10 h-10 text-white" />
            </div>
          </div>
          <div className="space-y-4">
            <h1 className="text-5xl font-light tracking-tight">EchoRemind</h1>
            <p className="text-white/40 text-lg font-light leading-relaxed">Sophisticated voice assistance. Integrated with Google AI.</p>
          </div>
          <button 
            onClick={signIn}
            className="w-full py-4 bg-indigo-600 text-white font-semibold rounded-xl flex items-center justify-center gap-3 hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20"
          >
            <LogIn className="w-5 h-5" />
            Begin Session
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#07080A] text-[#E0E0E6] font-sans overflow-hidden">
      {/* Main Control Area */}
      <div className="flex-1 flex flex-col p-12 border-r border-white/5 relative">
        <div className="absolute top-0 left-0 w-full h-full voice-glow pointer-events-none opacity-50"></div>
        
        <header className="flex justify-between items-center z-10">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-indigo-500 rounded-full shadow-[0_0_12px_rgba(99,102,241,0.6)]"></div>
            <span className="text-[10px] font-bold tracking-[0.3em] uppercase opacity-40">ECHO v2.1</span>
          </div>
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 hover:bg-white/5 rounded-lg border border-white/5 transition-all text-gray-500"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-3 bg-white/5 pr-4 pl-1 py-1 rounded-full border border-white/10 group cursor-pointer" onClick={() => auth.signOut()}>
              <img src={user.photoURL || ''} alt="" className="w-6 h-6 rounded-full opacity-80 group-hover:opacity-100" />
              <span className="text-[10px] font-mono opacity-20 uppercase tracking-widest group-hover:opacity-40">{user.displayName?.split(' ')[0]}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center z-10 max-w-2xl mx-auto w-full">
          <div className="relative mb-8">
            <AnimatePresence>
              {isListening && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1.6, opacity: 0.05 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  transition={{ repeat: Infinity, duration: 2, ease: "easeOut" }}
                  className="absolute -inset-24 bg-indigo-500 rounded-full blur-3xl"
                />
              )}
            </AnimatePresence>
            
            <button
              onClick={toggleListening}
              disabled={isProcessing}
              className={`relative z-10 w-48 h-48 rounded-full border border-white/10 flex items-center justify-center bg-white/5 backdrop-blur-xl transition-all duration-500 ${
                isListening 
                ? 'border-indigo-500/50 shadow-[0_0_50px_rgba(99,102,241,0.15)]' 
                : 'hover:bg-white/10 hover:border-white/20'
              }`}
            >
              <div className={`absolute inset-4 rounded-full border border-indigo-500/10 ${isListening ? 'animate-pulse border-indigo-500/30' : ''}`} />
              {isListening ? (
                <Mic className="w-12 h-12 text-indigo-400" />
              ) : (
                <MicOff className="w-12 h-12 text-white/20" />
              )}
            </button>
          </div>

          <div className="text-center space-y-4 w-full">
            <h2 className="text-3xl font-light tracking-tight max-w-lg mx-auto leading-snug h-24 flex items-center justify-center italic text-white/90 px-4">
              {isProcessing ? (
                <span className="text-indigo-400 opacity-60 animate-pulse font-mono uppercase text-xs tracking-[0.25em]">Syncing...</span>
              ) : transcript ? (
                <span>"{transcript}"</span>
              ) : (
                <span className="opacity-30">"Remind me to call Marcus at <span className="text-indigo-400/50">6:30 PM</span>"</span>
              )}
            </h2>
            <div className="flex flex-col items-center gap-2">
               <p className={`text-[10px] tracking-[0.4em] uppercase font-bold transition-opacity duration-500 ${isListening ? 'text-indigo-500 opacity-100' : 'text-white/20 opacity-40'}`}>
                {isListening ? 'Channel Open' : 'System Ready'}
              </p>
            </div>
          </div>
        </main>

        <footer className="z-10 bg-white/5 p-6 rounded-3xl border border-white/5 backdrop-blur-sm max-w-2xl mx-auto w-full mb-8 space-y-6">
           <form 
            onSubmit={(e) => { e.preventDefault(); handleProcessReminder(textInput); }}
            className="relative group"
           >
             <input 
              type="text" 
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a command or reminder..." 
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-lg font-light placeholder:opacity-20 focus:outline-none focus:border-indigo-500/50 transition-all pr-16"
             />
             <button 
              type="submit"
              disabled={!textInput.trim() || isProcessing}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-indigo-600 rounded-xl hover:bg-indigo-500 transition-colors disabled:opacity-20 disabled:grayscale transition-all"
             >
               <Send className="w-5 h-5 text-white" />
             </button>
           </form>
           <div className="flex justify-between items-center px-2">
             <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
                <span className="text-[9px] uppercase tracking-[0.2em] opacity-30 font-bold">Neural Engine v3.0 Active</span>
             </div>
             <p className="text-[9px] font-mono opacity-10 uppercase tracking-widest">Protocol: SECURE-AES-256</p>
           </div>
        </footer>
      </div>

      {/* Sidebar Schedule */}
      <aside className="w-[450px] bg-black/20 p-12 flex flex-col border-l border-white/5">
        <div className="flex items-center justify-between mb-12">
          <div className="flex flex-col">
            <h3 className="text-[10px] tracking-[0.2em] uppercase font-bold opacity-40">{showHistory ? 'History' : 'Schedule'}</h3>
            <span className="text-[9px] font-mono opacity-10 uppercase">{showHistory ? 'Archived Records' : 'Pending Operations'}</span>
          </div>
          <div className="flex items-center gap-3">
             <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`p-2 rounded-lg border transition-all flex items-center gap-2 ${showHistory ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' : 'bg-white/5 border-white/5 text-gray-400 hover:text-white'}`}
             >
                {showHistory ? <ListTodo className="w-4 h-4" /> : <History className="w-4 h-4" />}
                <span className="text-[9px] font-bold uppercase tracking-tight">{showHistory ? 'View Tasks' : 'View History'}</span>
             </button>
             <span className="text-[10px] font-mono opacity-20 bg-white/5 px-2 py-1 rounded border border-white/5 uppercase tracking-tighter">{displayedList.length}</span>
          </div>
        </div>

        <div className="space-y-6 flex-1 overflow-y-auto pr-2 custom-scrollbar">
          <AnimatePresence initial={false} mode="popLayout">
            {displayedList.length === 0 ? (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-20 text-center space-y-4"
              >
                <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto border border-white/5">
                   {showHistory ? <History className="w-5 h-5 text-white/10" /> : <Clock className="w-5 h-5 text-white/10" />}
                </div>
                <p className="text-[10px] uppercase tracking-widest opacity-20">{showHistory ? 'History Empty' : 'Workspace Clear'}</p>
              </motion.div>
            ) : (
              displayedList.map((reminder) => (
                <motion.div
                  key={reminder.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={`reminder-card p-6 rounded-2xl group relative overflow-hidden transition-all ${reminder.status === 'completed' ? 'opacity-40 grayscale' : ''}`}
                >
                  <div className={`absolute top-0 left-0 w-1 h-full transition-all ${
                    reminder.priority === 'high' ? 'bg-red-500/40 group-hover:bg-red-500' :
                    reminder.priority === 'medium' ? 'bg-orange-500/40 group-hover:bg-orange-500' :
                    'bg-indigo-500/40 group-hover:bg-indigo-500'
                  }`}></div>
                  
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-[10px] font-mono text-indigo-400 tracking-wider bg-indigo-500/10 px-2 py-0.5 rounded uppercase">
                      {format(reminder.time, 'HH:mm')}
                    </span>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {reminder.status === 'pending' && (
                        <button 
                          onClick={() => completeReminder(reminder.id!)}
                          className="p-1.5 hover:bg-green-500/20 text-green-500/40 hover:text-green-500 rounded-lg transition-all"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button 
                        onClick={() => deleteReminder(reminder.id!)}
                        className="p-1.5 hover:bg-red-500/20 text-red-500/40 hover:text-red-500 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-white/80 leading-relaxed">{reminder.task}</p>
                  <div className="mt-4 flex items-center justify-between opacity-30">
                    <div className="flex items-center gap-1.5">
                       <span className={`w-1 h-1 rounded-full ${
                        reminder.priority === 'high' ? 'bg-red-500' :
                        reminder.priority === 'medium' ? 'bg-orange-500' :
                        'bg-indigo-500'
                       }`}></span>
                       <span className="text-[9px] uppercase tracking-widest font-bold">Priority {reminder.priority}</span>
                    </div>
                    <span className="text-[9px] font-mono">{format(reminder.time, 'MMM d')}</span>
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        <div className="mt-auto pt-10 border-t border-white/5 bg-black/10 -mx-12 px-12 pb-12 rounded-t-3xl border-t border-indigo-500/10">
          <div className="flex flex-col gap-6 opacity-40 hover:opacity-100 transition-opacity">
            <div className="space-y-2">
              <div className="flex justify-between text-[9px] font-bold uppercase tracking-tighter italic">
                <span>Core Temperature</span>
                <span>32°C</span>
              </div>
              <div className="w-full h-0.5 bg-white/5 rounded-full overflow-hidden">
                <div className="w-1/3 h-full bg-indigo-500/50"></div>
              </div>
            </div>
            
            <div className="flex justify-between items-center text-[9px] uppercase tracking-[0.2em] font-bold">
              <span>Security Status</span>
              <span className="flex items-center gap-1.5 text-green-400">
                <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse"></span> 
                Stable
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}



