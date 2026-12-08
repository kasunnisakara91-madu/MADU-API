import { Router, Response } from 'express';
import { requireApiKeyAndCoins, AuthRequest } from '../middleware/auth.ts';
import {
  searchSongs,
  getSongDetails,
  getDownloadInfo,
} from '../scripts/song_service.ts';
import {
  isChaminduConfigured,
  chaminduSearch,
  chaminduSong,
  chaminduDownload,
  chaminduYtmp3,
} from '../scripts/chamindu_service.ts';
import { getSettings } from '../db/store.ts';

export const apiRouter = Router();

/**
 * GET /api/health
 * Public status endpoint (0 coin cost)
 */
apiRouter.get('/health', requireApiKeyAndCoins('/api/health'), async (req: AuthRequest, res: Response) => {
  const settings = await getSettings();
  res.json({
    status: true,
    code: 200,
    message: 'CRIMINAL-API System is Operational',
    data: {
      apiName: settings.apiName,
      version: settings.apiVersion,
      poweredBy: settings.poweredBy,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      nodeVersion: process.version,
      status: 'ONLINE',
      chaminduBridgeConfigured: isChaminduConfigured(),
      features: ['real-time song search', 'audio stream metadata', 'high-speed download resolution', 'ytmp3 resolution'],
    },
  });
});

/**
 * GET /api/search?q={query}
 * Search songs with Chamindu upstream (if configured) or real Audius catalog
 */
apiRouter.get('/search', requireApiKeyAndCoins('/api/search'), async (req: AuthRequest, res: Response) => {
  try {
    const query = req.query.q as string;
    if (!query || !query.trim()) {
      res.status(400).json({
        status: false,
        error: 'BAD_REQUEST',
        message: 'Query parameter "q" is required. Example: /api/search?q=believer',
      });
      return;
    }

    if (isChaminduConfigured()) {
      try {
        const chaminduRes = await chaminduSearch(query);
        res.json({
          ...chaminduRes,
          status: true,
          code: 200,
          query,
          upstream: 'api.chamindu.site',
        });
        return;
      } catch (chaminduErr: any) {
        console.warn('[Chamindu Bridge] /api/search fallback to built-in engine:', chaminduErr.message);
      }
    }

    const songs = await searchSongs(query);

    res.json({
      status: true,
      code: 200,
      query,
      totalResults: songs.length,
      data: songs,
    });
  } catch (err: any) {
    res.status(500).json({
      status: false,
      error: 'SONG_SEARCH_FAILED',
      message: err.message || 'Failed to search songs',
    });
  }
});

/**
 * GET /api/song?q={query}
 * Get specific song details & direct playable audio stream
 */
apiRouter.get('/song', requireApiKeyAndCoins('/api/song'), async (req: AuthRequest, res: Response) => {
  try {
    const query = req.query.q as string;
    if (!query || !query.trim()) {
      res.status(400).json({
        status: false,
        error: 'BAD_REQUEST',
        message: 'Query parameter "q" is required. Example: /api/song?q=starboy or trackId',
      });
      return;
    }

    if (isChaminduConfigured()) {
      try {
        const chaminduRes = await chaminduSong(query);
        res.json({
          ...chaminduRes,
          status: true,
          code: 200,
          query,
          upstream: 'api.chamindu.site',
        });
        return;
      } catch (chaminduErr: any) {
        console.warn('[Chamindu Bridge] /api/song fallback to built-in engine:', chaminduErr.message);
      }
    }

    const song = await getSongDetails(query);

    res.json({
      status: true,
      code: 200,
      query,
      data: song,
    });
  } catch (err: any) {
    res.status(500).json({
      status: false,
      error: 'SONG_FETCH_FAILED',
      message: err.message || 'Failed to retrieve song details',
    });
  }
});

/**
 * GET /api/download?q={query}
 * Resolve high quality download link & stream info
 */
apiRouter.get('/download', requireApiKeyAndCoins('/api/download'), async (req: AuthRequest, res: Response) => {
  try {
    const query = (req.query.q || req.query.url) as string;
    if (!query || !query.trim()) {
      res.status(400).json({
        status: false,
        error: 'BAD_REQUEST',
        message: 'Query parameter "q" is required. Example: /api/download?q=despacito',
      });
      return;
    }

    if (isChaminduConfigured()) {
      try {
        const chaminduRes = await chaminduDownload(query);
        res.json({
          ...chaminduRes,
          status: true,
          code: 200,
          query,
          upstream: 'api.chamindu.site',
        });
        return;
      } catch (chaminduErr: any) {
        console.warn('[Chamindu Bridge] /api/download fallback to built-in engine:', chaminduErr.message);
      }
    }

    const downloadInfo = await getDownloadInfo(query);

    res.json({
      status: true,
      code: 200,
      query,
      data: downloadInfo,
    });
  } catch (err: any) {
    res.status(500).json({
      status: false,
      error: 'DOWNLOAD_RESOLUTION_FAILED',
      message: err.message || 'Failed to resolve download url',
    });
  }
});

/**
 * GET /api/ytmp3?q={query}&url={url}
 * Resolve MP3 audio via Chamindu upstream (when CHAMINDU_API_KEY is set) or built-in engine
 */
apiRouter.get('/ytmp3', requireApiKeyAndCoins('/api/ytmp3'), async (req: AuthRequest, res: Response) => {
  try {
    const target = (req.query.url || req.query.q) as string;
    if (!target || !target.trim()) {
      res.status(400).json({
        status: false,
        error: 'BAD_REQUEST',
        message: 'Query parameter "q" or "url" is required. Example: /api/ytmp3?q=believer',
      });
      return;
    }

    if (isChaminduConfigured()) {
      try {
        const chaminduRes = await chaminduYtmp3(target);
        res.json({
          ...chaminduRes,
          status: true,
          code: 200,
          query: target,
          upstream: 'api.chamindu.site',
        });
        return;
      } catch (chaminduErr: any) {
        console.warn('[Chamindu Bridge] /api/ytmp3 fallback to built-in engine:', chaminduErr.message);
      }
    }

    const downloadInfo = await getDownloadInfo(target);
    res.json({
      status: true,
      code: 200,
      query: target,
      data: downloadInfo,
    });
  } catch (err: any) {
    res.status(500).json({
      status: false,
      error: 'YTMP3_RESOLUTION_FAILED',
      message: err.message || 'Failed to resolve MP3 audio',
    });
  }
});
