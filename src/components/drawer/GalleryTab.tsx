import React, { useRef, useState } from 'react';
import { Check, Globe, Image as ImageIcon, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Artwork } from '../../types';
import { readFileAsDataUrl } from '../../utils/storage';

interface GalleryTabProps {
  artworks: Artwork[];
  activeArtworkId: string;
  onSelectArtwork: (id: string) => void;
  onAddArtwork: (artwork: Artwork) => Promise<void>;
  onDeleteArtwork: (id: string) => Promise<void>;
}

interface ArticResult {
  id: number;
  title: string;
  artist_display: string;
  date_display: string;
  image_id: string;
}

type GallerySection = 'all' | 'local' | 'web';

const ArtworkThumb: React.FC<{
  artwork: Artwork;
  isActive: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}> = ({ artwork, isActive, onSelect, onDelete }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="group relative flex flex-col">
      <button
        type="button"
        onClick={onSelect}
        className={`relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#1C1A17] text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C89B63] ${
          isActive
            ? 'ring-2 ring-[#C89B63] ring-offset-2 ring-offset-[#141210]'
            : 'border border-[#F4EFE6]/10 hover:border-[#F4EFE6]/30'
        }`}
      >
        {!failed ? (
          <img
            src={artwork.src}
            alt={artwork.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-[#1C1916] text-[#A39B8F]">
            <ImageIcon className="w-6 h-6" />
          </div>
        )}
        {isActive && (
          <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#C89B63] text-[#0C0B0A] flex items-center justify-center shadow-md">
            <Check className="w-4 h-4 stroke-[2.5]" />
          </span>
        )}
      </button>

      <div className="mt-2 flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F4EFE6] truncate">{artwork.title}</p>
          <p className="text-xs text-[#A39B8F] truncate">
            {artwork.category} · {artwork.source === 'curated' ? 'Tuyển chọn' : artwork.source === 'local' ? 'Từ máy' : 'Từ Web'}
          </p>
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Xóa tranh ${artwork.title}`}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A39B8F] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export const GalleryTab: React.FC<GalleryTabProps> = ({
  artworks,
  activeArtworkId,
  onSelectArtwork,
  onAddArtwork,
  onDeleteArtwork,
}) => {
  const [section, setSection] = useState<GallerySection>('all');
  const [webUrl, setWebUrl] = useState('');
  const [webTitle, setWebTitle] = useState('');
  const [webError, setWebError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Open Museum Web Search (Art Institute of Chicago public domain API)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ArticResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const localArtworks = artworks.filter((a) => a.source === 'local');
  const webArtworks = artworks.filter((a) => a.source === 'web');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      let lastId = '';
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await readFileAsDataUrl(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        const art: Artwork = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: cleanName || 'Ảnh thư viện',
          artist: 'Thư viện thiết bị',
          category: 'Cá nhân',
          src: dataUrl,
          source: 'local',
          createdAt: Date.now(),
        };
        await onAddArtwork(art);
        lastId = art.id;
      }
      if (lastId) onSelectArtwork(lastId);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddWebUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebError('');
    const trimmed = webUrl.trim();
    if (!trimmed) {
      setWebError('Vui lòng nhập đường dẫn ảnh (https://...)');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setWebError('Đường dẫn cần bắt đầu bằng http:// hoặc https://');
        return;
      }
    } catch {
      setWebError('Đường dẫn ảnh không hợp lệ.');
      return;
    }

    const art: Artwork = {
      id: `web-${Date.now()}`,
      title: webTitle.trim() || 'Tranh từ Web',
      artist: parsed.hostname.replace(/^www\./, ''),
      category: 'Trực tuyến',
      src: trimmed,
      source: 'web',
      createdAt: Date.now(),
    };
    await onAddArtwork(art);
    onSelectArtwork(art.id);
    setWebUrl('');
    setWebTitle('');
  };

  const handleMuseumSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchError('');
    setHasSearched(true);
    try {
      const endpoint = `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(
        q
      )}&limit=8&fields=id,title,artist_display,date_display,image_id`;
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('Network error');
      const json = (await res.json()) as { data?: ArticResult[] };
      const valid = (json.data || []).filter((item) => Boolean(item.image_id));
      setSearchResults(valid);
    } catch {
      setSearchError(
        'Không thể kết nối kho bảo tàng trực tuyến lúc này. Bạn vẫn có thể dán đường dẫn ảnh trực tiếp bên trên hoặc tải ảnh từ máy.'
      );
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handlePickMuseumResult = async (item: ArticResult) => {
    const src = `https://www.artic.edu/iiif/2/${item.image_id}/full/1686,/0/default.jpg`;
    const art: Artwork = {
      id: `artic-${item.id}`,
      title: item.title || 'Tác phẩm bảo tàng',
      artist: item.artist_display?.split('\n')[0] || 'Art Institute of Chicago',
      category: 'Bảo tàng mở',
      year: item.date_display || undefined,
      src,
      source: 'web',
      createdAt: Date.now(),
    };
    await onAddArtwork(art);
    onSelectArtwork(art.id);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation segmented buttons */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/10">
        <button
          type="button"
          onClick={() => setSection('all')}
          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            section === 'all'
              ? 'bg-[#26221D] text-[#F4EFE6]'
              : 'text-[#A39B8F] hover:text-[#F4EFE6]'
          }`}
        >
          Bộ sưu tập
        </button>
        <button
          type="button"
          onClick={() => setSection('local')}
          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            section === 'local'
              ? 'bg-[#26221D] text-[#F4EFE6]'
              : 'text-[#A39B8F] hover:text-[#F4EFE6]'
          }`}
        >
          Thư viện máy
        </button>
        <button
          type="button"
          onClick={() => setSection('web')}
          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            section === 'web'
              ? 'bg-[#26221D] text-[#F4EFE6]'
              : 'text-[#A39B8F] hover:text-[#F4EFE6]'
          }`}
        >
          Từ Web
        </button>
      </div>

      {section === 'all' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#A39B8F]">
            <span>Tất cả tác phẩm · {artworks.length} bức tranh</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {artworks.map((art) => (
              <ArtworkThumb
                key={art.id}
                artwork={art}
                isActive={art.id === activeArtworkId}
                onSelect={() => onSelectArtwork(art.id)}
                onDelete={
                  art.source !== 'curated'
                    ? () => void onDeleteArtwork(art.id)
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      )}

      {section === 'local' && (
        <div className="space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full min-h-[120px] rounded-2xl border border-dashed border-[#C89B63]/45 bg-[#1B1815] hover:bg-[#221E1A] transition-colors p-5 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer"
          >
            <Upload className="w-6 h-6 text-[#C89B63]" />
            <div>
              <p className="text-sm font-medium text-[#F4EFE6]">
                {isUploading ? 'Đang lưu ảnh vào máy...' : 'Chọn ảnh từ thư viện thiết bị'}
              </p>
              <p className="mt-1 text-xs text-[#A39B8F]">
                Hỗ trợ JPG, PNG, WebP · Lưu ngoại tuyến trên thiết bị
              </p>
            </div>
          </button>

          {localArtworks.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[#A39B8F]">
                Ảnh đã tải lên · {localArtworks.length} ảnh
              </p>
              <div className="grid grid-cols-2 gap-4">
                {localArtworks.map((art) => (
                  <ArtworkThumb
                    key={art.id}
                    artwork={art}
                    isActive={art.id === activeArtworkId}
                    onSelect={() => onSelectArtwork(art.id)}
                    onDelete={() => void onDeleteArtwork(art.id)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#A39B8F] text-center py-4">
              Chưa có ảnh cá nhân nào. Hãy chọn tranh hoặc ảnh chụp yêu thích từ điện thoại của bạn.
            </p>
          )}
        </div>
      )}

      {section === 'web' && (
        <div className="space-y-6">
          {/* Direct URL form */}
          <form onSubmit={(e) => void handleAddWebUrl(e)} className="space-y-3">
            <label className="block text-sm font-medium text-[#F4EFE6]">
              Dán đường dẫn ảnh trực tiếp
            </label>
            <input
              type="url"
              value={webUrl}
              onChange={(e) => setWebUrl(e.target.value)}
              placeholder="https://example.com/painting.jpg"
              className="w-full min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/14 px-3.5 text-sm text-[#F4EFE6] placeholder:text-[#787066] focus:border-[#C89B63] focus:outline-none"
            />
            <input
              type="text"
              value={webTitle}
              onChange={(e) => setWebTitle(e.target.value)}
              placeholder="Tên tác phẩm (không bắt buộc)"
              className="w-full min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/14 px-3.5 text-sm text-[#F4EFE6] placeholder:text-[#787066] focus:border-[#C89B63] focus:outline-none"
            />
            {webError && <p className="text-xs text-red-400">{webError}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#C89B63] text-[#0C0B0A] text-sm font-semibold hover:bg-[#D5AA74] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Chiếu ảnh từ đường dẫn này
            </button>
          </form>

          <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#F4EFE6]">
              <Globe className="w-4 h-4 text-[#C89B63]" />
              <span>Tìm tranh bảo tàng mở (Art Institute)</span>
            </div>
            <form onSubmit={(e) => void handleMuseumSearch(e)} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="VD: Monet, Van Gogh, landscape..."
                className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/14 px-3.5 text-sm text-[#F4EFE6] placeholder:text-[#787066] focus:border-[#C89B63] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                aria-label="Tìm kiếm tranh bảo tàng"
                className="min-w-[48px] min-h-[44px] rounded-xl bg-[#26221D] border border-[#F4EFE6]/12 text-[#F4EFE6] hover:bg-[#312C26] transition-colors flex items-center justify-center cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {searching && (
              <p className="text-xs text-[#A39B8F] py-3">Đang tìm kiếm trong kho lưu trữ bảo tàng...</p>
            )}
            {searchError && <p className="text-xs text-amber-300 leading-relaxed">{searchError}</p>}

            {!searching && hasSearched && searchResults.length === 0 && !searchError && (
              <p className="text-xs text-[#A39B8F] py-2">
                Không tìm thấy tác phẩm phù hợp. Hãy thử từ khóa tiếng Anh như &ldquo;Monet&rdquo;, &ldquo;forest&rdquo;, hoặc &ldquo;water lilies&rdquo;.
              </p>
            )}

            {searchResults.length > 0 && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {searchResults.map((item) => {
                  const thumb = `https://www.artic.edu/iiif/2/${item.image_id}/full/400,/0/default.jpg`;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handlePickMuseumResult(item)}
                      className="group text-left flex flex-col cursor-pointer"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#1C1A17] border border-[#F4EFE6]/10 group-hover:border-[#C89B63] transition-colors">
                        <img
                          src={thumb}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-[#F4EFE6] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#A39B8F] truncate">
                        {item.artist_display?.split('\n')[0] || 'Công cộng'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {webArtworks.length > 0 && (
            <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
              <p className="text-xs text-[#A39B8F]">Tranh web đã lưu · {webArtworks.length}</p>
              <div className="grid grid-cols-2 gap-4">
                {webArtworks.map((art) => (
                  <ArtworkThumb
                    key={art.id}
                    artwork={art}
                    isActive={art.id === activeArtworkId}
                    onSelect={() => onSelectArtwork(art.id)}
                    onDelete={() => void onDeleteArtwork(art.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
