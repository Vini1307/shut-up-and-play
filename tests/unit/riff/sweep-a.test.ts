import { RIFF_TUNINGS } from '../../../src/riff/generate';
import { sweep } from './sweep';

const HALF = Math.ceil(RIFF_TUNINGS.length / 2);
sweep(RIFF_TUNINGS.slice(0, HALF));
