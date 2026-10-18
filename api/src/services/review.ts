import { env } from '../env.js';
export const isDriverReviewPhone = (phone: string) => env.mode === 'demo' && Boolean(env.reviewDriverPhone) && phone === env.reviewDriverPhone;
