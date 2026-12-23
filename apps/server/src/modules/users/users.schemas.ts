import { z } from 'zod';

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => {
      try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid HTTP or HTTPS URL' },
  );

const nameFields = {
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
};

export const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.string().min(1).optional(),
  ...nameFields,
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;

const profileEditableFields = {
  name: z.string().min(1).optional(),
  ...nameFields,
  handle: z.string().regex(/^[a-z0-9_]{3,20}$/).optional(),
  bio: z.string().max(160).nullable().optional(),
  location: z.string().nullable().optional(),
};

const hasAtLeastOneField = (value: object) =>
  Object.keys(value).length > 0;

export const UpdateAuthUserSchema = z
  .object({
    name: z.string().min(1).optional(),
    ...nameFields,
  })
  .refine(hasAtLeastOneField, {
    message: 'At least one field must be provided',
  });

export type UpdateAuthUserInput = z.infer<typeof UpdateAuthUserSchema>;

export const UpdateAdminUserSchema = z
  .object(profileEditableFields)
  .refine(hasAtLeastOneField, {
    message: 'At least one field must be provided',
  });

export type UpdateAdminUserInput = z.infer<typeof UpdateAdminUserSchema>;

export const UpdateUserSchema = z
  .object({
    ...profileEditableFields,
    image: httpUrlSchema.nullable().optional(),
    imageUploadReceipt: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (typeof data.image === 'string') {
      if (!data.imageUploadReceipt) {
        ctx.addIssue({
          code: 'custom',
          message: 'An upload receipt is required to update the image',
          path: ['imageUploadReceipt'],
        });
      }
    } else if (data.image === null) {
      if (data.imageUploadReceipt !== undefined) {
        ctx.addIssue({
          code: 'custom',
          message: 'An upload receipt must not be provided when removing the image',
          path: ['imageUploadReceipt'],
        });
      }
    } else if (data.imageUploadReceipt !== undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'An upload receipt requires an image',
        path: ['imageUploadReceipt'],
      });
    }

    if (
      Object.keys(data).filter((key) => key !== 'imageUploadReceipt').length ===
      0
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'At least one field must be provided',
        path: [],
      });
    }
  });

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

export const SetRoleSchema = z.object({
  role: z.string().min(1),
});

export type SetRoleInput = z.infer<typeof SetRoleSchema>;
