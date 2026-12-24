import { flushSync } from 'react-dom';
import { sweepFrom, sweepPage } from '../components/liquid-glass/glass-sweep';
import sweepSoundUrl from '../assets/sweep.mp3';

const SWEEP_COLORS = ['#3a0099', '#6001ff', '#9b5cff', '#e0ccff'];
const sweepAudio = typeof Audio !== 'undefined' ? new Audio(sweepSoundUrl) : null;

export function sweepToCatalog(event, navigate, to = '/catalog') {
  const control = event?.currentTarget;
  const change = () => flushSync(() => navigate(to));
  if (
    !control ||
    !sweepPage({ ...sweepFrom(control, 'center'), colors: SWEEP_COLORS, work: Promise.resolve(), change })
  ) {
    navigate(to);
    return;
  }

  if (sweepAudio) {
    sweepAudio.volume = 0.3;
    sweepAudio.currentTime = 0;
    sweepAudio.play().catch(() => {});
  }
}
