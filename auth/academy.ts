import { createAcademy, type AcademyContext, type AcademyServiceContext } from '@agentgo-tw/app-sdk';
import type { RequestHandler } from 'express';

declare global {
  namespace Express {
    interface Request {
      academy?: AcademyContext | null;
      academyService?: AcademyServiceContext | null;
    }
    interface Locals {
      userUuid: string;
    }
  }
}

export const academy = createAcademy();

export const requireMember: RequestHandler = (req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const userUuid = req.academy?.user.uuid;
  if (!userUuid) {
    // This app has no standalone login or trusted legacy session.
    res.status(401).json({
      code: 'LOGIN_REQUIRED',
      message: '請從 AI 研究所開啟策房智庫。',
      login_url: academy.baseUrl,
    });
    return;
  }

  res.locals.userUuid = userUuid;
  next();
};
