import { z } from 'zod';

export const notificationKindSchema = z.enum(['like', 'comment', 'follow']);
export type NotificationKind = z.infer<typeof notificationKindSchema>;

export const notificationActorSchema = z.object({
  id: z.string(),
  name: z.string(),
  handle: z.string().nullable().optional(),
  avatar: z.string().nullable().optional(),
});
export type NotificationActor = z.infer<typeof notificationActorSchema>;

export const notificationSchema = z.object({
  id: z.string(),
  kind: notificationKindSchema,
  actor: notificationActorSchema,
  postId: z.string().nullable().optional(),
  excerpt: z.string().nullable().optional(),
  read: z.boolean(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationsListSchema = z.object({
  items: z.array(notificationSchema),
  total: z.number().int().min(0),
});
export type NotificationsList = z.infer<typeof notificationsListSchema>;

export const markNotificationsReadSchema = z.object({
  ids: z.array(z.string()).max(100),
});
export type MarkNotificationsReadInput = z.input<typeof markNotificationsReadSchema>;
