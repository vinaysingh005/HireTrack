import { Notification } from '../models/Notification.js';

export async function createNotification({ recipient, type = 'system', title, message, link = '', metadata = {} }) {
  try {
    if (!recipient) return null;
    return await Notification.create({
      recipient,
      type,
      title,
      message,
      link,
      metadata,
    });
  } catch (err) {
    console.warn('[Notify] Failed to create notification:', err.message);
    return null;
  }
}
