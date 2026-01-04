import { useRef, useState, useEffect, useCallback } from "react";
import { CrepeEngine } from "../audio/CrepeEngine";
import { PitchData, DiagnosisResult } from "../types/pitch";

export function usePitchEngine() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const engineRef = useRef<CrepeEngine | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);

  const [isRunning, setIsRunning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [latestPitch, setLatestPitch] = useState<PitchData | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (isRunning) return;
    setError(null);
    setDiagnosis(null);

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;

      if (!engineRef.current) {
        engineRef.current = new CrepeEngine();
      }

      await engineRef.current.start(ctx, (data: PitchData) => {
        const now = performance.now();
        if (now - lastUpdateTimeRef.current > 33) {
          setLatestPitch(data);
          lastUpdateTimeRef.current = now;
        }
      });
      
      setIsRunning(true);
    } catch (err) {
      console.error("Engine Start Error:", err);
      setError("マイクの起動に失敗しました。");
      setIsRunning(false);
    }
  }, [isRunning]);

  const stop = useCallback(async () => {
    if (!isRunning) return;
    setIsRunning(false);
    setIsAnalyzing(true);

    try {
      if (engineRef.current) {
        const res = await engineRef.current.stop();
        setDiagnosis(res);
      }
    } catch (err) {
      console.error("Engine Stop Error:", err);
      setError("解析に失敗しました。");
    } finally {
      setIsAnalyzing(false);
    }
  }, [isRunning]);

  useEffect(() => {
    return () => {
      engineRef.current?.stop().catch(() => {});
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close();
      }
    };
  }, []);

  return {
    isRunning,
    isAnalyzing,
    pitch: latestPitch?.pitch ?? 0,
    note: latestPitch?.note ?? "--",
    confidence: latestPitch?.confidence ?? 0,
    diagnosis,
    error,
    start,
    stop,
  };
}