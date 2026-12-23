/**
 * Browser audio recording wrapper using MediaRecorder API.
 */

let mediaRecorder: MediaRecorder | null = null;
let chunks: Blob[] = [];

/** Safari records WebM only from 18.4; before that it has MP4. */
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/mp4"];

export const isRecordingSupported = (): boolean =>
  !!navigator.mediaDevices && "getUserMedia" in navigator.mediaDevices && "MediaRecorder" in window;

export const startRecording = async (): Promise<void> => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  chunks = [];
  try {
    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    mediaRecorder.start();
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop()); // Do not leave the microphone on.
    mediaRecorder = null;
    throw error;
  }
};

export const stopRecording = (): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder) { reject(new Error("Not recording")); return; }
    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: (mediaRecorder?.mimeType || "audio/webm").split(";")[0] });
      // Stop all tracks
      mediaRecorder?.stream.getTracks().forEach((t) => t.stop());
      mediaRecorder = null;
      chunks = [];
      resolve(blob);
    };
    mediaRecorder.stop();
  });
};

export const isRecording = (): boolean =>
  mediaRecorder?.state === "recording";

export const getAudioUrl = (blob: Blob): string =>
  URL.createObjectURL(blob);
