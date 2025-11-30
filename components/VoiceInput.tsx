"use client";

import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';

interface VoiceInputProps {
    onTranscript: (text: string) => void;
    language?: string;
}

export default function VoiceInput({ onTranscript, language = 'en-IN' }: VoiceInputProps) {
    const [isListening, setIsListening] = useState(false);
    const [isSupported, setIsSupported] = useState(true);
    const [transcript, setTranscript] = useState('');
    const recognitionRef = useRef<any>(null);
    const isManualStop = useRef(false);

    useEffect(() => {
        // Check if browser supports speech recognition
        const SpeechRecognition =
            (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setIsSupported(false);
            console.warn('Speech Recognition not supported in this browser');
            return;
        }

        // Initialize speech recognition
        const recognition = new SpeechRecognition();
        recognition.lang = language;
        recognition.continuous = false; // Changed to false to stop after each phrase
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            console.log('🎤 Voice recognition started');
            setIsListening(true);
            isManualStop.current = false;
        };

        recognition.onresult = (event: any) => {
            let finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcriptPiece = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcriptPiece + ' ';
                } else {
                    interimTranscript += transcriptPiece;
                }
            }

            // Update display
            const fullTranscript = finalTranscript || interimTranscript;
            setTranscript(fullTranscript);

            // Send final transcript to parent
            if (finalTranscript) {
                onTranscript(finalTranscript.trim());
                // Auto-stop after sending transcript
                if (recognitionRef.current && !isManualStop.current) {
                    recognitionRef.current.stop();
                }
            }
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            setIsListening(false);
            setTranscript('');
        };

        recognition.onend = () => {
            console.log('🎤 Voice recognition ended');
            setIsListening(false);
            setTranscript('');

            // Don't auto-restart
            isManualStop.current = false;
        };

        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch (e) {
                    // Ignore errors on cleanup
                }
            }
        };
    }, [language, onTranscript]);

    const toggleListening = () => {
        if (!recognitionRef.current) return;

        if (isListening) {
            // User manually stopped
            isManualStop.current = true;
            recognitionRef.current.stop();
            setTranscript('');
        } else {
            // User manually started
            setTranscript('');
            try {
                recognitionRef.current.start();
            } catch (e) {
                console.error('Failed to start recognition:', e);
                setIsListening(false);
            }
        }
    };

    if (!isSupported) {
        return null; // Don't show anything if not supported
    }

    return (
        <div className="flex items-center gap-2">
            <button
                type="button"
                onClick={toggleListening}
                className={`p-2 rounded-full transition-all ${isListening
                        ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                    }`}
                title={isListening ? 'Stop listening' : 'Start voice input'}
            >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
            </button>

            {isListening && transcript && (
                <div className="text-sm text-gray-600 italic max-w-xs truncate">
                    {transcript}
                </div>
            )}
        </div>
    );
}
