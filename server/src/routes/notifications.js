import express from 'express';
import { Notification } from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';
import { validateObjectId, validateQuery } from '../middleware/validate.js';
import { notificationsQuerySchema } from '../middleware/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/', validateQuery(notificationsQuerySchema), async (req, res, next) => {
  try {
    const { page, limit, unreadOnly } = req.validatedQuery;
    const filter = { recipient: req.user._id };
    if (unreadOnly === 'true') filter.isRead = false;

    const skip = (page - 1) * limit;
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);
    res.json({
      notifications,
      unreadCount,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    const result = await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    res.json({ message: 'All notifications marked as read.', modifiedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', validateObjectId('id'), async (req, res, next) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/unread', validateObjectId('id'), async (req, res, next) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: false },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
