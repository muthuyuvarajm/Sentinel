import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Command,
  CornerDownLeft,
  Mic,
  MicOff,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  matchVoiceCommands,
  resolveTopVoiceCommand,
  type ParsedVoiceCommand,
  type VoiceActionId,
} from '../core/voiceCommandParser';
import type { LanguageCode } from '../lib/i18n';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function mapLanguageToSpeechLocale(lang: LanguageCode): string {
  switch (lang) {
    case 'es':
      return 'es-ES';
    case 'fr':
      return 'fr-FR';
    case 'de':
      return 'de-DE';
    default:
      return 'en-US';
  }
}

function describeSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Allow microphone permissions in your browser or type a command below.';
    case 'no-speech':
      return 'No speech detected. Click the microphone to try again or type a natural-language action.';
    case 'audio-capture':
      return 'No microphone input device was found. You can still type natural-language commands below.';
    case 'network':
      return 'Speech recognition service is temporarily unreachable. Type your command below instead.';
    case 'aborted':
      return '';
    default:
      return `Voice capture interrupted (${code}). Try again or type your command below.`;
  }
}

interface VoiceCommandModalProps {
  open: boolean;
  isInAdminPortal: boolean;
  lang: LanguageCode;
  onClose: () => void;
  onExecuteAction: (actionId: VoiceActionId, spokenOrTypedQuery: string) => void;
}

export function VoiceCommandModal({
  open,
  isInAdminPortal,
  lang,
  onClose,
  onExecuteAction,
}: VoiceCommandModalProps) {
  const [query, setQuery] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [autoRunVoice, setAutoRunVoice] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const autoRunRef = useRef(autoRunVoice);
  const isInAdminRef = useRef(isInAdminPortal);

  useEffect(() => {
    autoRunRef.current = autoRunVoice;
  }, [autoRunVoice]);

  useEffect(() => {
    isInAdminRef.current = isInAdminPortal;
  }, [isInAdminPortal]);

  const speechSupported = useMemo(() => getSpeechRecognitionConstructor() !== null, []);

  const effectiveQuery = (interimTranscript ? `${query} ${interimTranscript}` : query).trim();

  const matches: ParsedVoiceCommand[] = useMemo(
    () => matchVoiceCommands(effectiveQuery, { isInAdminPortal, limit: 8 }),
    [effectiveQuery, isInAdminPortal],
  );

  // Keep keyboard highlight index within bounds as filter results update
  useEffect(() => {
    setActiveIndex((prev) => {
      if (matches.length === 0) return 0;
      return Math.min(prev, matches.length - 1);
    });
  }, [matches.length]);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.onstart = null;
        rec.stop();
      } catch {
        // Ignore already-stopped recognition errors
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const executeMatchedCommand = useCallback(
    (actionId: VoiceActionId, label: string, sourceText: string) => {
      stopListening();
      setStatusMessage(`Triggered: ${label}`);
      onExecuteAction(actionId, sourceText);
      onClose();
    },
    [onClose, onExecuteAction, stopListening],
  );

  const startListening = useCallback(() => {
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setVoiceError(
        'Native browser SpeechRecognition is unavailable here. Type any natural-language action below.',
      );
      return;
    }

    stopListening();
    setVoiceError(null);
    setStatusMessage(null);
    setInterimTranscript('');

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = mapLanguageToSpeechLocale(lang);

      recognition.onstart = () => {
        setIsListening(true);
        setStatusMessage('Listening… speak an action like "Show critical alerts" or "Run breach drill".');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalText += `${text} `;
          } else {
            interimText += `${text} `;
          }
        }

        const cleanInterim = interimText.trim();
        const cleanFinal = finalText.trim();
        setInterimTranscript(cleanInterim);

        if (cleanFinal) {
          setQuery(cleanFinal);
          setInterimTranscript('');
          const resolved = resolveTopVoiceCommand(cleanFinal, {
            isInAdminPortal: isInAdminRef.current,
          });
          if (resolved && autoRunRef.current) {
            executeMatchedCommand(resolved.item.id, resolved.item.label, cleanFinal);
          } else if (resolved) {
            setStatusMessage(
              `Heard "${cleanFinal}" — press Enter to run ${resolved.item.label}.`,
            );
          } else {
            setStatusMessage(
              `Heard "${cleanFinal}" — no exact match yet. Refine or choose an action below.`,
            );
          }
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const message = describeSpeechError(event.error);
        if (message) {
          setVoiceError(message);
        }
        setIsListening(false);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Unable to start microphone capture. Check browser permissions or type below.');
    }
  }, [executeMatchedCommand, lang, stopListening]);

  // Reset modal state and focus input when opened; stop voice capture when closed
  useEffect(() => {
    if (!open) {
      stopListening();
      return;
    }
    setQuery('');
    setInterimTranscript('');
    setVoiceError(null);
    setStatusMessage(null);
    setActiveIndex(0);

    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      stopListening();
    };
  }, [open, stopListening]);

  // Keyboard controls inside modal (Escape, Arrows, Enter)
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        stopListening();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (matches.length === 0 ? 0 : (prev + 1) % matches.length));
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          matches.length === 0 ? 0 : (prev - 1 + matches.length) % matches.length,
        );
        return;
      }
      if (event.key === 'Enter' && matches.length > 0) {
        const selected = matches[activeIndex] ?? matches[0];
        if (selected) {
          event.preventDefault();
          executeMatchedCommand(
            selected.item.id,
            selected.item.label,
            effectiveQuery || selected.item.examplePhrase,
          );
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, effectiveQuery, executeMatchedCommand, matches, onClose, open, stopListening]);

  if (!open) return null;

  const quickExamples = isInAdminPortal
    ? ['Show critical alerts', 'Run breach drill', 'Open log vault', 'Switch to dark mode']
    : ['Switch to dark mode', 'Open accessibility settings', 'Open admin portal'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-command-modal-title"
      data-testid="voice-command-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          stopListening();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh] pb-6 overflow-y-auto"
    >
      <div className="w-full max-w-xl window-suede rounded-lg shadow-2xl border border-[var(--sentinel-border)] overflow-hidden">
        {/* Compact Command Header */}
        <div className="px-4 py-3 border-b border-[var(--sentinel-divider)] flex items-center justify-between gap-2 bg-[var(--sentinel-nude)]/70">
          <div className="flex items-center gap-2 min-w-0">
            <Command className="w-4 h-4 text-[var(--sentinel-accent)] shrink-0" aria-hidden="true" />
            <h2
              id="voice-command-modal-title"
              className="font-title text-sm font-semibold text-[var(--sentinel-ink)] truncate"
            >
              Quick Voice &amp; Natural-Language Actions
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] text-[var(--sentinel-ink-muted)]">
              ⌘K / Ctrl+K · Esc
            </span>
            <button
              type="button"
              onClick={() => {
                stopListening();
                onClose();
              }}
              aria-label="Close quick command modal"
              data-testid="voice-command-close-btn"
              className="p-1 rounded text-[var(--sentinel-ink-muted)] hover:text-[var(--sentinel-ink)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Natural-Language Input + Native SpeechRecognition Trigger */}
        <div className="p-4 border-b border-[var(--sentinel-divider)] space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[var(--sentinel-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={effectiveQuery}
                onChange={(e) => {
                  setInterimTranscript('');
                  setQuery(e.target.value);
                  setActiveIndex(0);
                  setStatusMessage(null);
                }}
                placeholder={
                  isListening
                    ? 'Listening for voice command…'
                    : isInAdminPortal
                      ? 'Speak or type an action (e.g. "show critical alerts")'
                      : 'Speak or type an action (e.g. "switch to dark mode")'
                }
                aria-label="Natural-language command input"
                data-testid="voice-command-input"
                className="w-full pl-9 pr-8 py-2.5 text-sm rounded-md bg-[var(--sentinel-inset)] border border-[var(--sentinel-border)] text-[var(--sentinel-ink)] placeholder:text-[var(--sentinel-ink-muted)] focus:outline-none focus:border-[var(--sentinel-accent)]"
              />
              {effectiveQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setInterimTranscript('');
                    setStatusMessage(null);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear command query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--sentinel-ink-muted)] hover:text-[var(--sentinel-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => (isListening ? stopListening() : startListening())}
              data-testid="voice-command-mic-btn"
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop voice recognition' : 'Start voice recognition'}
              title={
                speechSupported
                  ? isListening
                    ? 'Stop listening'
                    : 'Start native SpeechRecognition'
                  : 'Browser SpeechRecognition unavailable'
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isListening
                  ? 'bg-[#DC2626] text-white border-[#DC2626] hover:bg-[#B91C1C]'
                  : speechSupported
                    ? 'bg-[var(--sentinel-accent)] text-white border-[var(--sentinel-accent)] hover:bg-[var(--sentinel-accent-hover)]'
                    : 'bg-[var(--sentinel-inset)] text-[var(--sentinel-ink-muted)] border-[var(--sentinel-border)] hover:border-[var(--sentinel-ink-muted)]'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{speechSupported ? 'Speak' : 'Voice N/A'}</span>
                </>
              )}
            </button>
          </div>

          {/* Speech status / Auto-run preference / Fallback info */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[var(--sentinel-ink-secondary)] min-w-0">
              {isListening ? (
                <span
                  role="status"
                  aria-live="polite"
                  data-testid="voice-listening-status"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]"
                >
                  <Volume2 className="w-3.5 h-3.5 animate-pulse shrink-0" aria-hidden="true" />
                  <span>Listening ({mapLanguageToSpeechLocale(lang)})…</span>
                </span>
              ) : statusMessage ? (
                <span role="status" aria-live="polite" className="truncate">
                  {statusMessage}
                </span>
              ) : speechSupported ? (
                <span className="text-[var(--sentinel-ink-muted)]">
                  Native browser SpeechRecognition ready · click Speak or type directly
                </span>
              ) : (
                <span
                  data-testid="voice-unsupported-notice"
                  className="text-[var(--sentinel-ink-muted)]"
                >
                  SpeechRecognition unavailable in this browser · type any natural-language command
                </span>
              )}
            </div>

            {speechSupported && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--sentinel-ink-secondary)] cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={autoRunVoice}
                  onChange={(e) => setAutoRunVoice(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-[var(--sentinel-border)] accent-[var(--sentinel-accent)] cursor-pointer"
                />
                <span>Auto-run voice match</span>
              </label>
            )}
          </div>

          {voiceError && (
            <div
              role="alert"
              data-testid="voice-command-error"
              className="px-3 py-2 rounded-md alert-pop-high text-xs font-medium text-[var(--sentinel-high-ink)]"
            >
              {voiceError}
            </div>
          )}

          {/* Quick clickable sample phrases */}
          {!effectiveQuery && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[var(--sentinel-ink-muted)] font-medium mr-0.5">Try saying:</span>
              {quickExamples.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => {
                    setQuery(phrase);
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  className="px-2 py-0.5 rounded border border-[var(--sentinel-border)] bg-[var(--sentinel-nude)] text-[var(--sentinel-ink-secondary)] hover:text-[var(--sentinel-ink)] hover:border-[var(--sentinel-accent)] transition-colors cursor-pointer"
                >
                  &ldquo;{phrase}&rdquo;
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Ranked Matching Commands List */}
        <div
          role="listbox"
          aria-label="Matching natural-language actions"
          data-testid="voice-command-results"
          className="max-h-80 overflow-y-auto p-2 space-y-1"
        >
          {matches.length === 0 ? (
            <div className="py-8 px-4 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[var(--sentinel-ink)]">
                No matching action for &ldquo;{effectiveQuery}&rdquo;
              </p>
              <p className="text-xs text-[var(--sentinel-ink-secondary)]">
                Try phrases like &ldquo;show critical alerts&rdquo;, &ldquo;open log vault&rdquo;,
                &ldquo;run breach drill&rdquo;, or &ldquo;switch to dark mode&rdquo;.
              </p>
            </div>
          ) : (
            matches.map((match, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={match.item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`voice-command-option-${match.item.id}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() =>
                    executeMatchedCommand(
                      match.item.id,
                      match.item.label,
                      effectiveQuery || match.item.examplePhrase,
                    )
                  }
                  className={`w-full text-left px-3 py-2.5 rounded-md flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--sentinel-accent-soft)] text-[var(--sentinel-accent-soft-ink)] border border-[var(--sentinel-accent)]/40'
                      : 'border border-transparent hover:bg-[var(--sentinel-nude)] text-[var(--sentinel-ink)]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[var(--sentinel-ink)]">
                        {match.item.label}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--sentinel-ink-muted)]">
                        · {match.item.category}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--sentinel-ink-secondary)] truncate">
                      {match.item.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[11px] font-mono text-[var(--sentinel-ink-muted)]">
                      &ldquo;{match.item.examplePhrase}&rdquo;
                    </span>
                    {isSelected && (
                      <CornerDownLeft
                        className="w-3.5 h-3.5 text-[var(--sentinel-accent)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[var(--sentinel-divider)] bg-[var(--sentinel-nude)]/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--sentinel-ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--sentinel-accent)]" aria-hidden="true" />
            <span>
              {isInAdminPortal
                ? 'Scoped to Sentinel Admin Console actions'
                : 'Workspace actions available · sign in to unlock incident actions'}
            </span>
          </span>
          <span className="font-mono tabular-nums">↑↓ navigate · ↵ run · Esc close</span>
        </div>
      </div>
    </div>
  );
}
