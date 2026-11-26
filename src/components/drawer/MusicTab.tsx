import React, { useRef } from 'react';
import { Music, Pause, Play, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { AudioTrack } from '../../types';

interface MusicTabProps {
  tracks: AudioTrack[];
  activeTrackId: string;
  isPlaying: boolean;
  volume: number;
  onSelectTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onVolumeChange: (vol: number) => void;
  onUploadAudio: (file: File) => void;
  onDeleteTrack: (trackId: string) => void;
}

export const MusicTab: React.FC<MusicTabProps> = ({
  tracks,
  activeTrackId,
  isPlaying,
  volume,
  onSelectTrack,
  onTogglePlay,
  onVolumeChange,
  onUploadAudio,
  onDeleteTrack,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const activeTrack = tracks.find((t) => t.id === activeTrackId) || tracks[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadAudio(file);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Now Playing & Volume */}
      <div className="rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/12 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F4EFE6] truncate">
              {activeTrack?.title}
            </p>
            <p className="text-xs text-[#A39B8F] truncate mt-0.5">
              {isPlaying ? 'Đang phát nhạc nền' : 'Đang tạm dừng'} · {activeTrack?.kind === 'custom' ? 'Nhạc từ máy' : 'Âm thanh không gian'}
            </p>
          </div>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc nền'}
            className="min-w-[48px] min-h-[48px] rounded-full bg-[#C89B63] text-[#0C0B0A] hover:bg-[#D5AA74] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onVolumeChange(volume > 0 ? 0 : 0.5)}
            aria-label={volume === 0 ? 'Bật tiếng' : 'Tắt tiếng'}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A39B8F] hover:text-[#F4EFE6] cursor-pointer"
          >
            {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={Math.round(volume * 100)}
            onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            aria-label="Âm lượng nhạc nền"
            className="gallery-slider flex-1"
          />
          <span className="font-mono text-xs text-[#C89B63] tabular-nums w-9 text-right">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      {/* Soundscape List */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#F4EFE6]">Không gian âm thanh tích hợp</p>
        <div className="divide-y divide-[#F4EFE6]/8">
          {tracks.map((track) => {
            const isSelected = track.id === activeTrackId;
            return (
              <div
                key={track.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(track.id)}
                  className="flex-1 min-w-0 min-h-[48px] flex items-center gap-3 text-left rounded-xl px-2.5 -mx-2.5 hover:bg-[#F4EFE6]/5 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#C89B63] text-[#0C0B0A]'
                        : 'bg-[#1D1A17] text-[#A39B8F]'
                    }`}
                  >
                    {isSelected && isPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Music className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm truncate ${
                        isSelected ? 'font-semibold text-[#F4EFE6]' : 'font-medium text-[#D6CFC4]'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-xs text-[#A39B8F] truncate">{track.subtitle}</p>
                  </div>
                </button>
                {track.kind === 'custom' && (
                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track.id)}
                    aria-label={`Xóa bản nhạc ${track.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#A39B8F] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Upload custom MP3/WAV from Android storage */}
      <div className="border-t border-[#F4EFE6]/10 pt-5">
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full min-h-[48px] rounded-xl border border-[#F4EFE6]/15 bg-[#0C0B0A] hover:bg-[#1E1B18] text-sm font-medium text-[#F4EFE6] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Upload className="w-4 h-4 text-[#C89B63]" />
          <span>Chọn nhạc từ bộ nhớ máy (MP3, WAV)</span>
        </button>
      </div>
    </div>
  );
};
