import type { CacheEntry } from "../../../shared/types";
import { partOf, PARTS } from "../../../shared/parts";
import { provenance, setupPreview, shortDate, toneNumber, tuningParts } from "@/setup-preview";
import { Meter, Module, Strip } from "./Module";
import { PixelIcon } from "./PixelIcon";
import { SourceTag } from "./KnobRow";

function initials(song: string) {
  const words = song.split(/\s+/).filter((word) => word && !/^(the|a|an)$/i.test(word));
  const picked = (words.length ? words : [song]).slice(0, 2);
  return picked.map((word) => word[0]?.toUpperCase() ?? "").join("") || "?";
}

export function SongTile({
  entry,
  number,
  showWhy = false,
  onPickImage,
  onDelete,
}: {
  entry: CacheEntry;
  number: number;
  showWhy?: boolean;
  onPickImage?: (entry: CacheEntry) => void;
  onDelete?: (entry: CacheEntry) => void;
}) {
  const { song, artist } = entry.request;
  const part = partOf(entry.request);
  const preview = setupPreview(entry.result);
  const summary = entry.result.summary?.trim();
  const tuning = tuningParts(entry.result);
  const p = provenance(entry.result);
  const share = p.total ? p.documented / p.total : 0;

  return (
    <Module
      as="article"
      titleAs="p"
      tone="olive"
      icon="note"
      title={`Tone ${toneNumber(number)}`}
      aside={shortDate(entry.createdAt)}
      className="tj-entry"
      footer={
        <>
          <span className="tj-foot-meter">
            <Meter value={share} label={`${p.documented} of ${p.total} settings documented`} />
            <span className="tj-foot-text">{p.total ? `${p.documented}/${p.total} documented` : "Legacy result"}</span>
          </span>
          {(onPickImage || onDelete) && (
            <span className="tj-foot-actions">
              {onPickImage && (
                <button type="button" className="tj-icon-btn" aria-label={entry.image ? `Change image for ${song}` : `Pick image for ${song}`} title={entry.image ? "Change image" : "Pick image"} onClick={() => onPickImage(entry)}>
                  <PixelIcon name="image" />
                </button>
              )}
              {onDelete && (
                <button type="button" className="tj-icon-btn tj-icon-btn-danger" aria-label={`Delete ${song}`} title="Delete" onClick={() => onDelete(entry)}>
                  <PixelIcon name="trash" />
                </button>
              )}
            </span>
          )}
        </>
      }
    >
      <a href={`#/song/${entry.key}`} className="tj-entry-link">
        <span className="tj-thumb">
          {entry.image ? <img src={entry.image.src} alt="" /> : <span className="tj-initials">{initials(song)}</span>}
        </span>
        <span className="tj-entry-text">
          <h3 className="tj-entry-title">{song}</h3>
          <span className="tj-entry-artist">by {artist}</span>
          <span className="tj-tag tj-part-tag" data-part={part}>{PARTS[part].label}</span>
          {tuning && (
            <span className="tj-tag" title={tuning.strings.map((s) => s.note).join(" ") || undefined}>
              {tuning.name}<SourceTag n={entry.result.tuningSource} />
            </span>
          )}
        </span>
        <span className="tj-entry-go" aria-hidden="true"><PixelIcon name="arrow" /></span>
      </a>

      {showWhy && summary && (
        <div className="tj-blush">
          <Strip>What it sounds like</Strip>
          <p className="tj-excerpt">{summary}</p>
        </div>
      )}

      {preview && (
        <div className="tj-setup">
          <Strip aside={preview.extra > 0 ? `+${preview.extra} more` : undefined}>Setup</Strip>
          <p className="tj-setup-bass" title={preview.full !== preview.instrument ? preview.full : undefined}>{preview.instrument}</p>
          {preview.controls.length > 0 && (
            <ul className="tj-cells">
              {preview.controls.map((control) => (
                <li key={control.name}>
                  <span className="tj-cell-name">{control.name}</span>
                  <span className="tj-cell-value">{control.value}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Module>
  );
}
