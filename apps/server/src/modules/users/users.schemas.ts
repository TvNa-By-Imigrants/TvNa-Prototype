import { z } from 'zod';

const profileFields = {
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  image: z.string().url().nullable().optional(),
};

export const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.string().min(1).optional(),
  ...profileFields,
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;

const updateUserFields = {
  name: z.string().min(1).optional(),
  ...profileFields,
};

const hasAtLeastOneField = (value: object) =>
  Object.keys(value).length > 0;

export const UpdateAuthUserSchema = z
  .object(updateUserFields)
  .refine(hasAtLeastOneField, {
    message: 'At least one field must be provided',
  });

export type UpdateAuthUserInput = z.infer<typeof UpdateAuthUserSchema>;

export const UpdateUserSchema = z
  .object({
    ...updateUserFields,
    handle: z.string().regex(/^[a-z0-9_]{3,20}$/).optional(),
    bio: z.string().max(160).nullable().optional(),
    location: z.string().nullable().optional(),
  })
  .refine(hasAtLeastOneField, {
    message: 'At least one field must be provided',
  });

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

export const SetRoleSchema = z.object({
  role: z.string().min(1),
});

export type SetRoleInput = z.infer<typeof SetRoleSchema>;
