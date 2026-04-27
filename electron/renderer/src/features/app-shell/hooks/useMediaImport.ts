import { useCallback, useState } from 'react';
import { createProxyBackedArtifacts, MediabunnyFrameService, needsPreviewProxy, parseMediaFile } from '../../media/mediabunny-adapter';
import { executeTimelineCommand, insertClipCommand } from '../../timeline/commands';
import { rendererErrorStore } from '@shared/observability/error-store';
import { rendererLogger } from '@shared/observability/logger';
import type { AssetView } from '../../media/asset-view';
import type { FfprobeResult, Project } from '../../project/types';
import type { CommitProject } from './useProjectSession';

type UseMediaImportOptions = {
  project: Project;
  commitProject: CommitProject;
};

export const useMediaImport = ({ project, commitProject }: UseMediaImportOptions) => {
  const [assetViews, setAssetViews] = useState<AssetView[]>([]);
  const [importing, setImporting] = useState(false);
  const [frameService] = useState(() => new MediabunnyFrameService());

  const importFile = useCallback(
    async (file: File, originalPath: string) => {
      const runId = crypto.randomUUID();
      setImporting(true);
      rendererLogger.info('media.import.start', 'Importing media through Mediabunny.', { name: file.name, originalPath }, runId);

      try {
        let result = await parseMediaFile(file, originalPath);
        let previewFile = file;
        let diagnostics: FfprobeResult | undefined;

        if (needsPreviewProxy(result) && originalPath && window.videoWorkbench) {
          rendererLogger.warn(
            'media.import.proxy_needed',
            'Original video is not decodable in the renderer; generating an FFmpeg H.264 proxy for preview.',
            { name: file.name, codec: result.asset.codec, originalPath },
            runId
          );
          diagnostics = await window.videoWorkbench.probeWithFfprobe(originalPath);

          try {
            const proxy = await window.videoWorkbench.generateProxy(originalPath, {
              width: Math.min(1280, result.asset.width ?? 1280)
            });
            const proxyBytes = await window.videoWorkbench.readMediaFile(proxy.proxyPath);
            const proxyFile = new File([proxyBytes.data], proxyBytes.name, { type: proxyBytes.mimeType || 'video/mp4' });
            const proxyResult = await parseMediaFile(proxyFile, proxy.proxyPath);
            result = createProxyBackedArtifacts(result, proxyResult, proxy.proxyPath);
            previewFile = proxyFile;
            rendererLogger.info(
              'media.import.proxy_ready',
              'Proxy generated and registered for preview.',
              { proxyPath: proxy.proxyPath },
              runId
            );
          } catch (proxyError) {
            rendererErrorStore.capture('media_parse', proxyError, { name: file.name, originalPath, phase: 'proxy_preview' });
            result = {
              ...result,
              warnings: [
                ...result.warnings,
                `FFmpeg proxy generation failed: ${proxyError instanceof Error ? proxyError.message : String(proxyError)}`
              ]
            };
          }
        }

        await frameService.registerFile(result.asset, previewFile, result.filmstrip);
        setAssetViews((current) => [
          ...current.filter((item) => item.asset.id !== result.asset.id),
          {
            ...result,
            diagnostics
          }
        ]);

        const videoTrack = project.timeline.tracks.find((track) => track.type === 'video');
        let next: Project = {
          ...project,
          assets: [...project.assets, result.asset],
          timeline: {
            ...project.timeline,
            duration: Math.max(project.timeline.duration, result.asset.duration),
            tracks: project.timeline.tracks
          }
        };

        if (videoTrack && videoTrack.clips.length === 0) {
          next = {
            ...next,
            timeline: executeTimelineCommand(
              next.timeline,
              insertClipCommand(videoTrack.id, {
                id: `clip-${result.asset.id}`,
                assetId: result.asset.id,
                type: 'video',
                start: 0,
                duration: result.asset.duration,
                sourceStart: 0,
                sourceDuration: result.asset.duration
              })
            )
          };
        }

        commitProject(next);
        rendererLogger.info('media.import.done', 'Media imported and timeline updated.', { assetId: result.asset.id }, runId);
      } catch (error) {
        rendererErrorStore.capture('media_parse', error, { name: file.name, originalPath });
        rendererLogger.error('media.import.fail', error instanceof Error ? error.message : String(error), { originalPath }, runId);

        if (originalPath && window.videoWorkbench) {
          const diagnostics = await window.videoWorkbench.probeWithFfprobe(originalPath);
          setAssetViews((current) => [
            ...current,
            {
              asset: {
                id: crypto.randomUUID(),
                type: 'video',
                name: file.name,
                originalPath,
                duration: 0,
                metadata: { importFailed: true }
              },
              filmstrip: [],
              warnings: ['Mediabunny could not parse this file. ffprobe diagnostics are attached.'],
              diagnostics
            }
          ]);
        }
      } finally {
        setImporting(false);
      }
    },
    [commitProject, frameService, project]
  );

  return {
    assetViews,
    frameService,
    importing,
    importFile
  };
};
