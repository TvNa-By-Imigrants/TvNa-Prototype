import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { InjectDrizzle } from '@nest-native/drizzle';
import { fromNodeHeaders } from 'better-auth/node';
import { eq } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import { auth } from '../../auth.ts';
import { permissionsForRoles } from '../../auth/rbac.ts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.ts';
import type { AppDatabase } from '../../database.ts';
import { user } from '../../db/schema.ts';
import { UpdateAuthUserSchema } from '../users/users.schemas.ts';
import type { UpdateAuthUserInput } from '../users/users.schemas.ts';
import type { PublicUser } from '../users/users.service.ts';

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role?: string;
  banned?: boolean | null;
  firstName?: string | null;
  lastName?: string | null;
  image?: string | null;
  createdAt: Date;
};

type AuthenticatedRequest = FastifyRequest & {
  user?: SessionUser | null;
};

export type SelfUser = Omit<PublicUser, 'banned' | 'bio' | 'location'> & {
  permissions: string[];
};

export function toSelfUser(user: SessionUser, handle: string | null): SelfUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? 'user',
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    image: user.image ?? null,
    handle,
    createdAt: user.createdAt,
    permissions: permissionsForRoles(user.role),
  };
}

@Controller('api/me')
export class MeController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService<typeof auth>,
    @InjectDrizzle() private readonly db: AppDatabase,
  ) {}

  @Get()
  async getMe(@Req() req: AuthenticatedRequest): Promise<{ user: SelfUser }> {
    if (!req.user) {
      throw new UnauthorizedException();
    }
    const rows = await this.db
      .select({ handle: user.handle })
      .from(user)
      .where(eq(user.id, req.user.id))
      .limit(1);
    return { user: toSelfUser(req.user, rows[0]?.handle ?? null) };
  }

  @Patch()
  async updateMe(
    @Body(
      new ZodValidationPipe(UpdateAuthUserSchema, {
        forbiddenKeys: ['role', 'email', 'password', 'image'],
      }),
    )
    input: UpdateAuthUserInput,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ user: SelfUser }> {
    if (!req.user) {
      throw new UnauthorizedException();
    }

    await this.authService.api.updateUser({
      body: input,
      headers: fromNodeHeaders(req.headers),
    });

    const rows = await this.db
      .select({ handle: user.handle })
      .from(user)
      .where(eq(user.id, req.user.id))
      .limit(1);

    return { user: toSelfUser({ ...req.user, ...input }, rows[0]?.handle ?? null) };
  }
}
